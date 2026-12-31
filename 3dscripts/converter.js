'use strict';
// Adapted from the project's independently verified Node converter.
// File bytes remain within the current browser.
class Bytes extends Uint8Array {
  dv(){return new DataView(this.buffer,this.byteOffset,this.byteLength);}
  readUInt8(o){return this.dv().getUint8(o);}
  readUInt16LE(o){return this.dv().getUint16(o,true);}
  readUInt32LE(o){return this.dv().getUint32(o,true);}
  readFloatLE(o){return this.dv().getFloat32(o,true);}
  toString(encoding='utf8',start=0,end=this.length){return new TextDecoder(encoding==='ascii'?'windows-1252':'utf-8').decode(this.subarray(start,end));}
}
function fail(s) { throw new Error(s); }
function readGLB(arrayBuffer) {
  const b = new Bytes(arrayBuffer), magic = b.toString('ascii',0,4);
  if (b.length<20 || !['P3D ','glTF'].includes(magic) || b.readUInt32LE(4)!==2 || b.readUInt32LE(8)!==b.length) fail('Invalid P3D/GLB container');
  const chunks=new Map();let off=12;
  while(off<b.length) {
    if(off+8>b.length) fail('Truncated chunk header');
    const n=b.readUInt32LE(off),k=b.toString('ascii',off+4,off+8);off+=8;
    if(n%4||off+n>b.length||chunks.has(k))fail('Invalid/duplicate chunk');
    chunks.set(k,b.subarray(off,off+n));off+=n;
  }
  const doc=JSON.parse(chunks.get('JSON').toString('utf8').replace(/[ \x00]+$/g,'')), raw=chunks.get('BIN\0')||new Bytes(new ArrayBuffer(0));
  if(doc.asset?.version!=='2.0'||doc.buffers?.length!==1||doc.buffers[0].uri||doc.buffers[0].byteLength>raw.length)fail('Only self-contained single-BIN glTF 2.0 is supported');
  return {magic,doc,raw};
}
function view(doc,raw,i) {
  const v=doc.bufferViews[i],off=v.byteOffset??0,n=v.byteLength;
  if(v.buffer!==0||off<0||n<0||off+n>raw.length)fail('Invalid bufferView');
  return [raw.subarray(off,off+n),v];
}
function accessor(doc,raw,i,position) {
  const a=doc.accessors[i];
  if(a.sparse||a.bufferView===undefined)fail('Sparse/no-buffer accessor unsupported');
  const n=a.count,t=a.componentType,c=position?3:1;
  if(position?(a.type!=='VEC3'||t!==5126):(a.type!=='SCALAR'||![5121,5123,5125].includes(t)))fail('Unsupported accessor');
  const size={5121:1,5123:2,5125:4,5126:4}[t], [data,v]=view(doc,raw,a.bufferView);
  const off=a.byteOffset??0,stride=v.byteStride??c*size;
  if(!Number.isSafeInteger(n)||n<0||off<0||stride<c*size||(n&&off+(n-1)*stride+c*size>data.length))fail('Accessor out of bounds');
  const out=position?new Float32Array(n*c):new Uint32Array(n);
  const getter={5121:'readUInt8',5123:'readUInt16LE',5125:'readUInt32LE',5126:'readFloatLE'}[t];
  for(let j=0;j<n;j++)for(let k=0;k<c;k++)out[j*c+k]=data[getter](off+j*stride+k*size);
  return out;
}
let dracoPromise;
async function decodeDraco(doc,raw,p,ext) {
  const mod=await (dracoPromise??=DracoDecoderModule({locateFile: filename => new URL('vendor/draco_decoder.wasm', document.baseURI).href}));
  const [data]=view(doc,raw,ext.bufferView);
  const dec=new mod.Decoder(),buf=new mod.DecoderBuffer(),mesh=new mod.Mesh();
  let floats=null,face=null,status=null;
  try {
    buf.Init(new Int8Array(data.buffer,data.byteOffset,data.byteLength),data.length);
    if(dec.GetEncodedGeometryType(buf)!==mod.TRIANGULAR_MESH)fail('Draco is not a triangle mesh');
    status=dec.DecodeBufferToMesh(buf,mesh);
    if(!status.ok() || mesh.ptr===0) fail('Draco decode failed: '+status.error_msg());
    const at=dec.GetAttributeByUniqueId(mesh,ext.attributes.POSITION);
    if(!at||!at.ptr||at.num_components()!==3)fail('Missing Draco POSITION');
    floats=new mod.DracoFloat32Array();
    if(!dec.GetAttributeFloatForAllPoints(mesh,at,floats))fail('Draco positions unavailable');
    const pos=new Float32Array(mesh.num_points()*3), ix=new Uint32Array(mesh.num_faces()*3);
    for(let i=0;i<pos.length;i++)pos[i]=floats.GetValue(i);
    face=new mod.DracoInt32Array();
    for(let i=0;i<mesh.num_faces();i++){dec.GetFaceFromMesh(mesh,i,face);for(let j=0;j<3;j++)ix[i*3+j]=face.GetValue(j);}
    if(p.indices!==undefined&&ix.length!==doc.accessors[p.indices].count)fail('Decoded triangle count mismatch');
    return {pos,ix};
  } finally {
    for(const x of [face,floats,status,mesh,buf,dec])if(x)mod.destroy(x);
  }
}
async function primitive(doc,raw,p) {
  const mode=p.mode??4,ext=p.extensions?.KHR_draco_mesh_compression;
  if(![4,5,6].includes(mode))fail('Only triangle list/strip/fan supported');
  if(ext) {
    if(mode!==4)fail('Draco primitive must be triangles');
    return decodeDraco(doc,raw,p,ext);
  }
  const pos=accessor(doc,raw,p.attributes.POSITION,true);
  let ix=p.indices!==undefined?accessor(doc,raw,p.indices,false):Uint32Array.from({length:pos.length/3},(_,i)=>i);
  if(mode===4){if(ix.length%3)fail('Incomplete triangle list');return {pos,ix};}
  const out=new Uint32Array(Math.max(0,ix.length-2)*3);
  for(let i=0;i<ix.length-2;i++){
    const t=mode===6?[ix[0],ix[i+1],ix[i+2]]:i%2?[ix[i+1],ix[i],ix[i+2]]:[ix[i],ix[i+1],ix[i+2]];
    out.set(t,i*3);
  }
  return {pos,ix:out};
}
// Internal matrices row-major; glTF's explicit matrix is column-major.
const I=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function mul(A,B){const C=new Array(16).fill(0);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)C[4*i+j]+=A[4*i+k]*B[4*k+j];return C;}
function local(n){
  if(n.matrix){if(n.matrix.length!==16)fail('Invalid matrix');return n.matrix.map((_,i)=>n.matrix[(i%4)*4+Math.floor(i/4)]);}
  const t=n.translation??[0,0,0],s=n.scale??[1,1,1],q=n.rotation??[0,0,0,1],l=Math.hypot(...q);
  if(!l)fail('Zero quaternion');
  const [x,y,z,w]=q.map(v=>v/l);
  return [(1-2*(y*y+z*z))*s[0],2*(x*y-z*w)*s[1],2*(x*z+y*w)*s[2],t[0],
    2*(x*y+z*w)*s[0],(1-2*(x*x+z*z))*s[1],2*(y*z-x*w)*s[2],t[1],
    2*(x*z-y*w)*s[0],2*(y*z+x*w)*s[1],(1-2*(x*x+y*y))*s[2],t[2],0,0,0,1];
}
function determinant(m){return m[0]*(m[5]*m[10]-m[6]*m[9])-m[1]*(m[4]*m[10]-m[6]*m[8])+m[2]*(m[4]*m[9]-m[5]*m[8]);}
async function extract(doc,raw,scale){
  const meshes=doc.meshes??[],nodes=doc.nodes??[],cache=new Map(),parts=[];
  async function emit(mi,M){
    if(M.some(x=>!Number.isFinite(x))||M.slice(12).some((x,i)=>Math.abs(x-[0,0,0,1][i])>1e-8))fail('Invalid affine matrix');
    for(const [i,p] of meshes[mi].primitives.entries()){
      if(p.targets?.length)fail('Morph targets unsupported');
      const k=mi+':'+i;
      if(!cache.has(k))cache.set(k,await primitive(doc,raw,p));
      const {pos,ix}=cache.get(k),v=new Float32Array(pos.length);
      if(pos.length%3||ix.length%3)fail('Invalid primitive');
      for(let a=0;a<pos.length;a+=3){
        const x=pos[a],y=pos[a+1],z=pos[a+2];
        for(let j=0;j<3;j++)v[a+j]=(M[j*4]*x+M[j*4+1]*y+M[j*4+2]*z+M[j*4+3])*scale;
        if(!Number.isFinite(v[a])||!Number.isFinite(v[a+1])||!Number.isFinite(v[a+2]))fail('Nonfinite transformed vertices');
      }
      const out=new Float32Array(ix.length*3),flip=determinant(M)<0;
      for(let a=0;a<ix.length;a+=3){
        const is=flip?[ix[a],ix[a+2],ix[a+1]]:[ix[a],ix[a+1],ix[a+2]];
        for(let j=0;j<3;j++){if(is[j]>=v.length/3)fail('Index out of range');out.set(v.subarray(is[j]*3,is[j]*3+3),a*3+j*3);}
      }
      parts.push(out);
    }
  }
  async function visit(i,M,stack){
    if(stack.has(i))fail('Cycle in node graph');const n=nodes[i],W=mul(M,local(n)),next=new Set(stack).add(i);
    if(n.skin!==undefined)fail('Skinned geometry unsupported');
    if(n.mesh!==undefined)await emit(n.mesh,W);
    for(const c of n.children??[])await visit(c,W,next);
  }
  if(doc.scenes?.length){for(const i of doc.scenes[doc.scene??0].nodes??[])await visit(i,I(),new Set());}
  else if(nodes.length){const children=new Set(nodes.flatMap(n=>n.children??[]));for(let i=0;i<nodes.length;i++)if(!children.has(i))await visit(i,I(),new Set());}
  else{for(let i=0;i<meshes.length;i++)await emit(i,I());}
  return parts;
}

async function convertLocalFile(arrayBuffer,scaleOverride=null){
  const {magic,doc,raw}=readGLB(arrayBuffer),scale=scaleOverride===null?(magic==='P3D '?1:1000):Number(scaleOverride);
  if(!Number.isFinite(scale)||scale<=0)fail('Scale must be finite and positive');
  const parts=await extract(doc,raw,scale),count=parts.reduce((n,p)=>n+p.length/9,0);
  if(!count||count>0xffffffff||84+count*50>500000000)fail('Empty or too-large STL output');
  const out=new ArrayBuffer(84+count*50),dv=new DataView(out);
  new Uint8Array(out).set(new TextEncoder().encode('Local GLB/P3D conversion; binary STL'));
  dv.setUint32(80,count,true);
  let off=84,degenerate=0,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const p of parts)for(let a=0;a<p.length;a+=9){
    const ux=p[a+3]-p[a],uy=p[a+4]-p[a+1],uz=p[a+5]-p[a+2];
    const vx=p[a+6]-p[a],vy=p[a+7]-p[a+1],vz=p[a+8]-p[a+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz);
    if(!l)degenerate++;
    [nx,ny,nz].forEach((x,i)=>dv.setFloat32(off+i*4,l?x/l:0,true));
    for(let i=0;i<9;i++){const x=p[a+i];dv.setFloat32(off+12+i*4,x,true);min[i%3]=Math.min(min[i%3],x);max[i%3]=Math.max(max[i%3],x);}
    off+=50;
  }
  return {buffer:out,count,span:max.map((x,i)=>x-min[i]),scale,degenerate,format:magic==='P3D '?'P3D':'GLB'};
}
window.convertLocalFile=convertLocalFile;
