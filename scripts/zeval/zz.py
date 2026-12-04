import json, os, statistics as st
import os
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data', 'zema') + '/'
ALPH=[chr(c) for c in range(36,127) if chr(c)!='\\'][:90]; AI={c:i for i,c in enumerate(ALPH)}
def dec(s):
    out,prev,i=[],0,0
    while i<len(s):
        ch=s[i]
        if ch=='!': out.append(-1); i+=1; continue
        if ch=='#': prev=AI[s[i+1]]*90+AI[s[i+2]]; i+=3
        else: prev+=AI[ch]-43; i+=1
        out.append(prev)
    return out
def items(cat):
    C=json.load(open(ROOT+cat+'.json')); out=[]
    for g in C['groups']:
        for it in g[1]:
            k=it[5]; ch=json.load(open(ROOT+f'{cat}-{k[0]}.json'))
            out.append(dict(title=it[0],url=it[1],dur=it[2],o=it[3],ph=it[4],c=dec(ch[k[1]]),grp=g[0]))
    return out
def segs(c,gap=0.3):
    # voiced runs (20 fps), split at gaps >= gap s
    S=[];a=None;last=None
    for i,v in enumerate(c):
        if v>=0:
            if a is None: a=i
            elif (i-last)/20>=gap: S.append((a,last)); a=i
            last=i
    if a is not None: S.append((a,last))
    return S
def feats(c,a,b):
    v=[x/10 for x in c[a:b+1] if x>=0]; n=b-a+1
    if len(v)<3: return None
    # held-note frames: |delta| < 0.35 st over 4 consecutive frames
    hold=0
    for i in range(len(v)-3):
        if max(v[i:i+4])-min(v[i:i+4])<0.6: hold+=1
    return dict(dur=n/20, voiced=len(v)/n, hold=hold/max(1,len(v)-3), rng=max(v)-min(v), med=st.median(v))
def frame_feats(c):
    # per frame: is it a short dropout (1-5 unvoiced frames between voiced ones), held-note frame
    n=len(c); drop=[0]*n; i=0
    while i<n:
        if c[i]<0:
            j=i
            while j<n and c[j]<0: j+=1
            if 0<i and j<n and j-i<=5: drop[i]=1  # count dropout once at its start
            i=j
        else: i+=1
    held=[0]*n
    for i in range(n-3):
        w=c[i:i+4]
        if min(w)>=0 and max(w)-min(w)<=6: held[i]=1
    return drop,held
def win(c,drop,held,a,b):
    v=sum(1 for x in c[a:b] if x>=0)
    if v<10: return None
    return dict(dps=sum(drop[a:b])/(v/20), held=sum(held[a:b])/v, vd=v/(b-a))
