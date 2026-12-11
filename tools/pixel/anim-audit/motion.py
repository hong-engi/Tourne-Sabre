# 반복 시트의 움직임 측정. sheetaudit.py 다음에 실행. rigid=몸을 ±3px 맞춘 뒤 남는 차이(낮으면 미끄러짐, 높으면 그림이 통째로 바뀜), pace=프레임 간 차이의 고르지 않음.
import json,os,re
import numpy as np
from PIL import Image
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../frontend/src/')
d=json.load(open(os.path.join(os.environ.get('OUT','/tmp'),'audit.json')))
paths={}
src=open(R+'enemySheetArt.js').read()
imps=dict(re.findall(r"import (\w+) from '\./(assets/[^']+)'",src))
for key,u in re.findall(r"^\s+(\w+): \{url:(\w+)",src,re.M): paths[key]=imps.get(u)
def frames(key,fr):
    im=np.array(Image.open(R+paths[key]).convert('RGBA')).astype(int);fw=im.shape[1]//fr
    return [im[:,i*fw:(i+1)*fw] for i in range(fr)]
def diff(a,b):
    A=a[...,3]>40;B=b[...,3]>40;u=A|B
    if u.sum()==0:return 0
    return (((np.abs(a-b).sum(-1)>60)&u).sum())/u.sum()
def aligned(a,b):
    best=9
    for dy in range(-3,4):
        for dx in range(-3,4):
            best=min(best,diff(a,np.roll(np.roll(b,dy,0),dx,1)))
    return best
out={}
for r in d:
    if r['mode']!='loop' or r['frames']<2: continue
    F=frames(r['key'],r['frames']);n=len(F)
    raw=[diff(F[i],F[(i+1)%n]) for i in range(n)]
    al=[aligned(F[i],F[(i+1)%n]) for i in range(n)]
    out[r['key']]=dict(n=n,raw=[round(x,2) for x in raw],al=[round(x,2) for x in al],
        pace=round(float(np.std(raw)/max(.01,np.mean(raw))),2),
        rigid=round(float(np.mean(al)),2),noise=r['noise'],foot=max(r['foot'])-min(r['foot']),file=r['file'])
json.dump(out,open(os.path.join(os.environ.get('OUT','/tmp'),'motion.json'),'w'))
for k,v in sorted(out.items(),key=lambda x:x[1]['rigid']):
    print(k,v['n'],'rigid',v['rigid'],'pace',v['pace'],'noise',v['noise'],'foot',v['foot'],v['file'][:28])
