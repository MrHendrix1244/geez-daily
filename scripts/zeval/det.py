import sys, json; sys.path.insert(0,'.')
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from zz import *
def chant_start(c, step=10, W=40):
    # c: 20 fps, -1 unvoiced. returns frame index where chant starts (0 = no intro)
    n=len(c); d,h=frame_feats(c); lab=[]
    for s in range(0, max(1,n-W), step):
        v=sum(1 for x in c[s:s+W] if x>=0)
        if v<10: lab.append(None); continue
        hr=sum(h[s:s+W])/v
        lab.append('c' if hr>=0.3 else 's' if hr<0.2 else 'm')
    first=next((k for k,x in enumerate(lab) if x),None)
    if first is None or lab[first]=='c': return 0, lab
    lim=min(len(lab), int(30*20/step))
    for k in range(first, lim):
        run=[x for x in lab[k:k+7] if x]       # next ~3.5 s
        if lab[k]=='c' and len(run)>=4 and sum(1 for x in run if x=='c')/len(run)>=0.7:
            f=k*step
            # back up to the start of the voiced run containing f
            while f>0 and (c[f-1]>=0 or (f>=3 and max(c[f-3:f])>=0)): f-=1
            while f<n and c[f]<0: f+=1
            return f, lab
    return 0, lab
if __name__=='__main__':
    cats=[c['cat'] for c in json.load(open(ROOT+'index.json'))['cats']]
    for cat in cats:
        I=items(cat); L=[]
        for it in I:
            f,_=chant_start(it['c']); L.append(f/20)
        L2=sorted(L); nz=[x for x in L if x>0]
        print(cat, len(L), 'with intro', len(nz), 'median', round(sorted(nz)[len(nz)//2],1) if nz else '-', 'p90', round(sorted(nz)[int(len(nz)*.9)],1) if nz else '-')
    I=items('misbak'); print('Meskerem 1:', chant_start(I[0]['c'])[0]/20)
    for it in I[1:12]: print(it['title'][:30], chant_start(it['c'])[0]/20)
