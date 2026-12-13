"""Combine the exact published static shell and animated chassis for an orbit preview.
Does not triangulate or re-export either mesh; every input accessor is reused."""
from pathlib import Path
import json,struct,sys,hashlib
def load(p):
 b=p.read_bytes(); assert b[:8]==b'glTF\x02\x00\x00\x00'
 l,=struct.unpack_from('<I',b,12); d=json.loads(b[20:20+l]); stream=b[28+l:]
 assert len(d['buffers'])==1 and len(stream)%4==0 and not d['buffers'][0].get('uri')
 return d,stream,hashlib.sha256(b).hexdigest()
def main(a,b,target):
 f,v,fhash=load(a);s,w,shash=load(b)
 assert not any(k in s for k in ['animations','skins','cameras'])
 keys=('bufferViews','accessors','materials','textures','samplers','images','meshes','nodes')
 offsets={k:len(f.setdefault(k,[])) for k in keys}
 n0=offsets['nodes'];frame_nodes=f['nodes'];frame_names={n.get('name'):i for i,n in enumerate(frame_nodes)}
 ident=lambda n,key,d: n.get(key,d)==d
 assert all('matrix' not in n and ident(n,'rotation',[0,0,0,1]) and ident(n,'scale',[1,1,1]) for n in frame_nodes)
 # Record rest pose positions using the frame hierarchy. This also checks exact against the authored shell wrapper.
 pose={}
 def rest(i,parent):
  n=frame_nodes[i];o=[x+y for x,y in zip(parent,n.get('translation',[0,0,0]))];pose[i]=o
  for c in n.get('children',[]):rest(c,o)
 for i in f['scenes'][f.get('scene',0)]['nodes']:rest(i,[0,0,0])
 roots=s['scenes'][s.get('scene',0)]['nodes'];assert len(roots)==1
 shellroot=s['nodes'][roots[0]]
 assert ident(shellroot,'translation',[0,0,0]) and ident(shellroot,'rotation',[0,0,0,1]) and ident(shellroot,'scale',[1,1,1]) and 'matrix' not in shellroot
 expected=[];seen=set()
 for ix in shellroot.get('children',[]):
  n=s['nodes'][ix]; key=n['name'].removeprefix('Kit__');assert key!=n['name'] and key in frame_names and key not in seen
  seen.add(key);parent=frame_names[key];existing=n.get('translation',[0,0,0]);assert max(abs(x-y) for x,y in zip(existing,pose[parent]))<0.0001,(key,existing,pose[parent])
  assert ident(n,'rotation',[0,0,0,1]) and ident(n,'scale',[1,1,1]) and 'matrix' not in n
  n.pop('translation',None)
  frame_nodes[parent].setdefault('children',[]).append(ix+n0)
  expected.append(key)
 assert len(expected)>=4
 shellroot.pop('children',None)
 def ref(o,k,t):
  if k in o:o[k]+=offsets[t]
 for bv in s.get('bufferViews',[]):
  assert bv.get('buffer',0)==0; bv['byteOffset']=bv.get('byteOffset',0)+len(v)
 for ac in s.get('accessors',[]):
  assert 'sparse' not in ac
  ref(ac,'bufferView','bufferViews')
 for im in s.get('images',[]):ref(im,'bufferView','bufferViews');assert 'uri' not in im
 for t in s.get('textures',[]):ref(t,'source','images');ref(t,'sampler','samplers')
 def matrefs(m):
  for k,x in m.items():
   if isinstance(x,dict):
    if k.endswith('Texture'):ref(x,'index','textures')
    matrefs(x)
 for m in s.get('materials',[]):matrefs(m)
 for m in s.get('meshes',[]):
  for p in m['primitives']:
   assert 'extensions' not in p and 'targets' not in p
   p['attributes']={k:j+offsets['accessors'] for k,j in p['attributes'].items()}
   ref(p,'indices','accessors');ref(p,'material','materials')
 for n in s.get('nodes',[]):
  ref(n,'mesh','meshes')
  if 'children' in n:n['children']=[x+n0 for x in n['children']]
 for k in keys:
  f[k].extend(s.get(k,[]))
  if not f[k]:del f[k]
 for k in ['extensionsUsed','extensionsRequired']:
  val=sorted(set(f.get(k,[])+s.get(k,[])))
  if val:f[k]=val
 f['extras']={'purpose':'ASTROMECHA assembled orbit preview only','exact_chassis_sha256':fhash,'exact_shell_sha256':shash,'mounts':expected}
 z=v+w;f['buffers']=[{'byteLength':len(z)}]
 j=json.dumps(f,separators=(',',':'),ensure_ascii=True).encode();j+=b' '*((-len(j))%4)
 target.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(j)+len(z))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(z),b'BIN\0')+z)
 count=sum(f['accessors'][p['indices']]['count']//3 for m in f['meshes'] for p in m['primitives'])
 print(json.dumps(dict(file=target.name,mounts=len(expected),animations=len(f.get('animations',[])),triangles=count,chassis=fhash,shell=shash)))
if __name__=='__main__':main(*map(Path,sys.argv[1:]))
