# 적 몸체 시트 측정: 프레임 수, 발선, 연속 프레임 차이, 점 노이즈, 색 흔들림. 결과는 $OUT(기본 /tmp)/audit.json.
import re,json,sys,os
import numpy as np
from PIL import Image
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../frontend/src/')
src=open(R+'enemySheetArt.js').read()
imps=dict(re.findall(r"import (\w+) from '\./(assets/[^']+)'",src))
rows=[]
for key,body in re.findall(r"^\s+(\w+): \{(url:[^}]*)\}",src,re.M):
    m=re.search(r"url:(\w+)",body);fr=int(re.search(r"frames:(\d+)",body).group(1))
    mode=(re.search(r"mode:'(\w+)'",body) or [None,'?'])[1]
    path=imps.get(m.group(1))
    if not path: continue
    rows.append((key,path,fr,mode))
out=[]
for key,path,fr,mode in rows:
    im=np.array(Image.open(R+path).convert('RGBA')).astype(int)
    H,W=im.shape[:2]
    r={'key':key,'file':os.path.basename(path),'frames':fr,'mode':mode,'W':W,'H':H}
    if W%fr: r['bad_div']=True
    fw=W//fr
    F=[im[:,i*fw:(i+1)*fw] for i in range(fr)]
    A=[f[...,3]>40 for f in F]
    bb=[]
    for a in A:
        ys,xs=np.nonzero(a)
        bb.append((ys.min(),ys.max(),xs.mean()) if len(ys) else (0,0,0))
    r['empty']=sum(1 for a in A if a.sum()==0)
    r['foot']=[int(b[1]) for b in bb]; r['top']=[int(b[0]) for b in bb]
    r['cx']=[round(float(b[2]),1) for b in bb]
    # consecutive diff: fraction of union pixels that differ
    def d(i,j):
        u=A[i]|A[j]
        if u.sum()==0: return 0
        diff=(np.abs(F[i]-F[j]).sum(-1)>60)&u
        return diff.sum()/u.sum()
    seq=[d(i,i+1) for i in range(fr-1)]+([d(fr-1,0)] if mode=='loop' and fr>1 else [])
    r['diff']=[round(x,2) for x in seq]
    # noise: opaque pixels whose 4 neighbours all differ by >80 in RGB (isolated speckle)
    nz=[]
    for f,a in zip(F,A):
        rgb=f[...,:3];c=0;n=a.sum()
        if n==0: nz.append(0);continue
        pad=np.pad(rgb,((1,1),(1,1),(0,0)),mode='edge')
        iso=np.ones(a.shape,bool)
        for dy,dx in ((0,1),(2,1),(1,0),(1,2)):
            nb=pad[dy:dy+f.shape[0],dx:dx+f.shape[1]]
            iso&=np.abs(nb-rgb).sum(-1)>90
        nz.append((iso&a).sum()/n)
    r['noise']=round(float(np.mean(nz)),3)
    cols=[len(np.unique(f[a][:,:3]//8*8,axis=0)) for f,a in zip(F,A) if a.sum()]
    r['colors']=max(cols) if cols else 0
    # palette drift: hist of quantized colors, L1 between frames vs first
    def hist(f,a):
        q=(f[a][:,:3]//32); k=q[:,0]*64+q[:,1]*8+q[:,2]
        h=np.bincount(k,minlength=512).astype(float); return h/max(1,h.sum())
    hs=[hist(f,a) for f,a in zip(F,A) if a.sum()]
    r['pal_drift']=round(max(np.abs(h-hs[0]).sum() for h in hs)/2,2) if hs else 0
    r['area']=[int(a.sum()) for a in A]
    out.append(r)
json.dump(out,open(os.path.join(os.environ.get('OUT','/tmp'),'audit.json'),'w'))
print(len(out))
