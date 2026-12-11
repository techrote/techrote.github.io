#!/usr/bin/env python3
"""Build a pinned public gallery catalogue from the ART repo, never from the game repo."""
import argparse, concurrent.futures, json, re, subprocess, urllib.request
from pathlib import Path
ap=argparse.ArgumentParser()
ap.add_argument('--repo',help='Optional local techrote/entsta-maps checkout')
ap.add_argument('--ref',default='main')
ap.add_argument('--out',default='catalogue.json')
args=ap.parse_args()
API='https://api.github.com/repos/techrote/entsta-maps'
RAW='https://raw.githubusercontent.com/techrote/entsta-maps'
def fetch(url):
    req=urllib.request.Request(url,headers={'User-Agent':'Entropy-Station-atlas-builder'})
    with urllib.request.urlopen(req,timeout=40) as r:return r.read().decode()
def git(*a):return subprocess.check_output(['git','-C',args.repo,*a],text=True)
if args.repo:
    revision=git('rev-parse',args.ref).strip()
    entries={}
    for ln in git('ls-tree','-r',revision).splitlines():
        mode,typ,sha,path=ln.split(maxsplit=3)
        entries[path]=sha
    def read(path):return git('show',f'{revision}:{path}')
else:
    head=json.loads(fetch(f'{API}/commits/{args.ref}'))
    revision=head['sha']
    t=json.loads(fetch(f'{API}/git/trees/{head["commit"]["tree"]["sha"]}?recursive=1'))
    assert not t['truncated']
    entries={x['path']:x['sha'] for x in t['tree'] if x['type']=='blob'}
    def read(path):return fetch(f'{RAW}/{revision}/{path}')
groups={'layer-separation':'Layer separation','backing-recovery':'Backing recovery','layer-variations':'Layer variation','swap-validation':'Swap validation'}
date_re=re.compile(r'^(\d{4}-\d\d-\d\d)T(\d\d)(\d\d)Z-')
runs={}
for path in entries:
    parts=path.split('/')
    if len(parts)==4 and ((parts[:2]==['batches','ongoing-concepts']) or (parts[0]=='experiments' and parts[1] in groups)):
        runs.setdefault('/'.join(parts[:-1]),[]).append(path)
def clean(s):return re.sub(r'[*`]+','',re.sub(r'\[([^\]]+)\]\([^)]+\)',r'\1',s)).strip()
def row(item):
    folder,paths=item; kind=folder.split('/')[1]; concept=kind=='ongoing-concepts'
    md=f'{folder}/README.md'
    if md not in entries:return None
    pics=[t for t in paths if t.endswith(('.jpg','.jpeg','.png','.webp'))]
    if not pics:return None
    priorities=['comparison','before-after','proof','contact-sheet','four-states','preview','diagnostic','montage','swap','recess','layer']
    def score(p):
        name=Path(p).name
        return next((i for i,k in enumerate(priorities) if k in name),99)
    pic=sorted(pics,key=lambda p:(score(p),p))[0] if not concept else sorted(pics)[0]
    s=read(md)
    h=re.search(r'^# (.+)$',s,re.M); title=clean(h.group(1)) if h else folder.split('/')[-1]
    tags=re.search(r'^\*\*Tags:\*\* (.+)$',s,re.M|re.I)
    terms=[clean(t).rstrip('.') for t in re.split('·|;',tags.group(1)) if clean(t)] if tags else []
    desc=re.search(r'^\*\*(?:Readability|What works|Route reading|Spatial beat|PASS under fixed framing|Next):\*\* (.+)$',s,re.M|re.I)
    if desc: summary=clean(desc.group(1)).split('. ')[0] + '.'
    else:
        paras=[clean(v) for v in s.split('\n\n') if len(v)>90 and not v.startswith(('#','[','**Tags:', '<','-','11 December'))]
        summary=(paras[0].split('. ')[0]+'.') if paras else ''
    mat=re.search(r'(\d{3,5})\s*[×x]\s*(\d{3,5})',s)
    stamp=date_re.match(folder.split('/')[-1])
    date=f'{stamp[1]} {stamp[2]}:{stamp[3]} UTC' if stamp else ''
    return dict(id=folder,title=title,category='Concept' if concept else groups[kind],image=pic,blob=entries[pic],source=md,date=date,
                tags=list(dict.fromkeys(v.lower() for v in terms))[:12],summary=summary[:290],dim=list(map(int,mat.groups())) if mat and concept else None)
original=json.loads(read('catalogue.json'))
data=[dict(id=p['path'],title=p['title'],category='Concept',image=p['path'],blob=entries[p['path']],source=p['path'],
           date='',tags=[s.lower() for s in p.get('tags',[])],summary=p.get('caption',''),dim=[p['width'],p['height']]) for p in original['plates']]
with concurrent.futures.ThreadPoolExecutor(12) as pool:data+=list(filter(None,pool.map(row,sorted(runs.items()))))
assert data and len({x['id'] for x in data})==len(data)
data.sort(key=lambda x:x['date']+x['id'],reverse=True)
Path(args.out).write_text(json.dumps(dict(revision=revision,items=data),indent=2,ensure_ascii=False)+'\n')
print(revision,len(data),sum(x['category']=='Concept' for x in data))
