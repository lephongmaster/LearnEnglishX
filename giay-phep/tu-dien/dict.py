# Từ điển Anh Việt dùng ngoại tuyến: nghĩa từ dữ liệu của Hồ Ngọc Đức (GPL 2+), phiên âm Mỹ từ Misaki (Apache 2.0). Ra app/data/dict.bin (gzip, mỗi dòng một mục, đã sắp theo từ)
import sqlite3,json,re,gzip,html,sys
from wordfreq import zipf_frequency as zf
DB='/home/claude/meokisama/evdictionarygui/EVDatabase.db';M='/root/dl/g2p/misaki/data/'
gold=json.load(open(M+'us_gold.json'));sil=json.load(open(M+'us_silver.json'))
def ipa(w):
    for d in(gold,sil):
        for k in(w,w.capitalize(),w.upper()):
            v=d.get(k)
            if v: return v if isinstance(v,str) else v['DEFAULT'] or next(x for x in v.values() if x)
    return ''
POS={'danh từ':'n','động từ':'v','nội động từ':'v','ngoại động từ':'v','tính từ':'a','phó từ':'r','giới từ':'p','liên từ':'c','thán từ':'i','đại từ':'o','trợ động từ':'x','mạo từ':'t','số từ':'m'}
def tx(s): return re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>','',s))).strip().replace('|','/').replace('~','-').replace('\t',' ').replace(' ;',';').replace(' ,',',')
def parse(h):
    out=[];pos=''
    # khối h2 = từ loại, li cấp một = nghĩa, li lồng = ví dụ
    for part in re.split(r'(<h2>.*?</h2>)',h.split('</h1>',1)[-1],flags=re.S):
        m=re.match(r'<h2>(.*?)</h2>',part,re.S)
        if m:
            t=tx(m.group(1)).lower();pos=next((v for k,v in sorted(POS.items(),key=lambda x:-len(x[0])) if t.startswith(k)),'') ;continue
        p=re.sub(r'<h3>.*?</h3>','',part,flags=re.S);depth=0;cur=None;buf='';L=[]
        for tk in re.findall(r'<[^>]+>|[^<]+',p):
            if tk.startswith('<ul'):
                if depth==1 and cur is not None: L.append([1,buf]);buf=''
                depth+=1
            elif tk.startswith('</ul'): depth-=1;buf='' if depth else buf
            elif tk.startswith('<li'): cur=depth;buf=''
            elif tk.startswith('</li'):
                if buf.strip(): L.append([depth,buf]);buf=''
            elif tk in('<i>',): buf+='\x01'
            elif tk.startswith('<'): pass
            else: buf+=tk
        me=[];ex=None
        for d,t in L:
            if d==1:
                t=tx(t.replace('\x01',''))
                if t and len(t)<140: me.append(t)
            elif not ex and '\x01' in t:
                a,b=t.split('\x01',1);a=tx(a).rstrip(':').strip();b=tx(b.replace('\x01',''))
                if a and b and len(a)<70 and len(b)<80 and len(a.split())>2: ex=a+'='+b
        if me: out.append((pos,me[:5],ex))
    # gộp các khối cùng từ loại
    g=[]
    for p,m,e in out:
        f=next((x for x in g if x[0]==p),None)
        if f: f[1].extend(m);f[2]=f[2] or e
        else: g.append([p,m,e])
    return '~'.join('|'.join([p,'; '.join(m[:4]),*( [e] if e else [])]) for p,m,e in g[:4])
R={}
for w,h in sqlite3.connect(f'file:{DB}?mode=ro',uri=True).execute('select word,html from av'):
    w=w.strip().replace('’',"'");k=w.lower()
    if not re.fullmatch(r"[a-z][a-z' .\-]*",k) or len(k.split())>4: continue
    f=zf(k,'en')
    if ' ' in k or '-' in k:
        if f<1.5 and not(' ' in k and f>=1): continue
    elif f<1.7: continue
    s=parse(h)
    if s and k not in R: R[k]=s
n=len(R)
for d in(gold,sil):
    for w in d:
        k=w.lower()
        if k not in R and re.fullmatch(r"[a-z][a-z']*",k) and zf(k,'en')>=(1.5 if d is gold else 2): R[k]=''
# bổ sung nghĩa cho từ đời thường mà dữ liệu cũ chưa có
X=json.load(open('/mnt/project-files/mo-loi/src-tools/dict-them.json'))
for k,s in X.items(): R[k]=s
L=[f'{k}\t{ipa(k) if " " not in k else ""}\t{R[k]}' for k in sorted(R)]
b='\n'.join(L).encode();z=gzip.compress(b,9,mtime=0);open('/mnt/project-files/mo-loi/app/data/dict.bin','wb').write(z)
print(n,len(L),len(b)/1e6,len(z)/1e6)
for w in sys.argv[1:]: print(next((x for x in L if x.startswith(w+'\t')),None))
