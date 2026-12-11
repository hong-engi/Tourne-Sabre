# 이펙트(effectArt.js)·플레이어(기사 시트) 프레임 측정. 결과는 $OUT(기본 /tmp)/effect-audit.json.
# dup=거의 같은 연속 프레임 수, jump=연속 프레임 차이 최댓값, area=프레임별 불투명 픽셀 수, noise=외톨이 픽셀 비율.
import re,json,os,sys
import numpy as np
from PIL import Image
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../frontend/src/')
def entries():
    src=open(R+'effectArt.js').read()
    imps=dict(re.findall(r"import (\w+) from '\./(assets/[^']+)'",src))
    for key,body in re.findall(r"^\s+(\w+): \{(url:[^}]*)\}",src,re.M):
        u=re.search(r"url:(\w+)",body).group(1);fr=int(re.search(r"frames:(\d+)",body).group(1))
        g=re.search(r"groups:(\d+)",body);mode=(re.search(r"mode:'(\w+)'",body) or [None,'?'])[1]
        if u in imps: yield 'effect',key,imps[u],fr*(int(g.group(1)) if g else 1),mode,fr
    views={'knight-walk':(6,1),'knight-directions':(7,2),'knight-thrust':(3,3),'knight-fall':(3,3),'knight-dash':(3,3),'knight-hurt':(2,3)}
    for d in ('assets/pixel/','assets/pixel/knight-swordsaint/'):
        for n,(fr,v) in views.items(): yield 'player',d.split('/')[-2]+'/'+n,d+n+'.png',fr*v,'once' if v>1 else 'loop',fr
def noise(f,a):
    rgb=f[...,:3];n=a.sum()
    if n==0:return 0
    pad=np.pad(rgb,((1,1),(1,1),(0,0)),mode='edge');iso=np.ones(a.shape,bool)
    for dy,dx in ((0,1),(2,1),(1,0),(1,2)):
        iso&=np.abs(pad[dy:dy+f.shape[0],dx:dx+f.shape[1]]-rgb).sum(-1)>90
    return (iso&a).sum()/n
out=[]
for kind,key,path,total,mode,per in entries():
    im=np.array(Image.open(R+path).convert('RGBA')).astype(int);H,W=im.shape[:2]
    r=dict(kind=kind,key=key,file=os.path.basename(path),frames=total,per=per,mode=mode,W=W,H=H)
    if W%total:r['bad_div']=True
    fw=W//total;F=[im[:,i*fw:(i+1)*fw] for i in range(total)];A=[f[...,3]>40 for f in F]
    r['empty']=[i for i,a in enumerate(A) if a.sum()==0]
    def d(i,j):
        u=A[i]|A[j]
        return 0 if u.sum()==0 else float(((np.abs(F[i]-F[j]).sum(-1)>60)&u).sum()/u.sum())
    seq=[]
    for g in range(total//per):
        idx=list(range(g*per,(g+1)*per))
        seq+= [d(idx[k],idx[k+1]) for k in range(per-1)]+([d(idx[-1],idx[0])] if mode=='loop' and per>1 else [])
    r['diff']=[round(x,2) for x in seq]
    r['dup']=sum(1 for x in seq if x<.03 and per>1)
    r['jump']=round(max(seq),2) if seq else 0
    r['noise']=round(float(np.mean([noise(f,a) for f,a in zip(F,A)])),3)
    r['colors']=len(np.unique(im[im[...,3]>40][:,:3],axis=0))
    r['partial_alpha']=int(((im[...,3]>0)&(im[...,3]<255)).sum())
    r['area']=[int(a.sum()) for a in A]
    out.append(r)
json.dump(out,open(os.path.join(os.environ.get('OUT','/tmp'),'effect-audit.json'),'w'),ensure_ascii=False)
print(len(out))
