/* Read-only CPU orbit for browsers without WebGL. Native Blender remains the authoring source. */
const I=[1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
function multiply(a,b){const c=Array(16).fill(0);for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)c[j*4+i]+=a[k*4+i]*b[j*4+k];return c;}
function pose(n){
 if(n.matrix)return n.matrix;
 const [x,y,z,w]=n.rotation||[0,0,0,1], [a,b,c]=n.scale||[1,1,1], [d,e,f]=n.translation||[0,0,0];
 return [(1-2*y*y-2*z*z)*a,2*(x*y+z*w)*a,2*(x*z-y*w)*a,0,
  2*(x*y-z*w)*b,(1-2*x*x-2*z*z)*b,2*(y*z+x*w)*b,0,
  2*(x*z+y*w)*c,2*(y*z-x*w)*c,(1-2*x*x-2*y*y)*c,0,d,e,f,1];
}
function readModel(buffer){
 const bytes=new DataView(buffer);
 if(bytes.getUint32(0,true)!==0x46546c67)throw Error('Not GLB');
 const jsonSize=bytes.getUint32(12,true);
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonSize)));
 const off=28+jsonSize, verts=[],faces=[],palette=[];
 const props={5120:[1,'getInt8',127,true],5121:[1,'getUint8',255,false],5122:[2,'getInt16',32767,true],5123:[2,'getUint16',65535,false],5125:[4,'getUint32',4294967295,false],5126:[4,'getFloat32',1,true]};
 function read(i,k){
   const a=doc.accessors[i],b=doc.bufferViews[a.bufferView];
   if(!b||!props[a.componentType])throw Error('Unsupported preview geometry');
   const [size,method,scale]=props[a.componentType],stride=b.byteStride||k*size,start=off+(b.byteOffset||0)+(a.byteOffset||0);
   return {count:a.count,at:(j,c)=>{const u=bytes[method](start+j*stride+c*size,true);return a.normalized?Math.max(-1,u/scale):u;}};
 }
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 function node(i,m){
   const n=doc.nodes[i],g=multiply(m,pose(n));
   if(n.mesh!==undefined)for(const p of doc.meshes[n.mesh].primitives){
     if((p.mode??4)!==4 || p.attributes.POSITION===undefined)continue;
     const a=read(p.attributes.POSITION,3), bound=verts.length/3;
     for(let i=0;i<a.count;i++){
       const x=a.at(i,0),y=a.at(i,1),z=a.at(i,2);
       const v=[g[0]*x+g[4]*y+g[8]*z+g[12],g[1]*x+g[5]*y+g[9]*z+g[13],g[2]*x+g[6]*y+g[10]*z+g[14]];
       for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[k]);hi[k]=Math.max(hi[k],v[k]);}
       verts.push(...v);
     }
     const color=doc.materials?.[p.material]?.pbrMetallicRoughness?.baseColorFactor || [.42,.54,.58,1];
     const c=palette.length; palette.push(color.slice(0,3).map(x=>Math.max(19,Math.min(239,255*Math.pow(x,.455)))));
     const aa=p.indices===undefined?null:read(p.indices,1), count=aa?.count??a.count;
     for(let k=0;k+2<count;k+=3)faces.push(c,bound+(aa?aa.at(k,0):k),bound+(aa?aa.at(k+1,0):k+1),bound+(aa?aa.at(k+2,0):k+2));
   }
   for(const j of n.children||[])node(j,g);
 }
 for(const i of doc.scenes[doc.scene||0].nodes)node(i,I);
 if(!faces.length||!Number.isFinite(lo[0]))throw Error('No supported 3D triangle geometry');
 const scale=2.08/Math.max(.000001,...hi.map((a,i)=>a-lo[i])), mid=hi.map((a,i)=>(a+lo[i])/2);
 return {vertices:Float32Array.from(verts,(a,i)=>(a-mid[i%3])*scale),faces:Uint32Array.from(faces),palette};
}
export function makeCanvasOrbit(stage, buffer, orbit){
 const {vertices:v,faces:f,palette}=readModel(buffer);
 const c=document.createElement('canvas'); c.className='software-orbit';c.tabIndex=0;
 c.setAttribute('aria-label','Interactive software-rendered 3D model. Drag or use arrow keys to orbit, scroll or press plus and minus to zoom.');
 stage.append(c);const ctx=c.getContext('2d',{alpha:false});if(!ctx)throw Error('No canvas context');
 let w=0,h=0,frame=0,depth,img,bg;
 const xv=new Float32Array(v.length/3),yv=new Float32Array(v.length/3),zv=new Float32Array(v.length/3);
 const Cx=new Float32Array(v.length/3),Cy=new Float32Array(v.length/3);
 const base=(orbit||'25deg 60deg auto').match(/-?[0-9.]+/g)?.map(Number)||[25,60];
 const rad=Math.PI/180;
 let yaw=base[0]*rad,pitch=(90-base[1])*rad,zoom=1,held=null;
 function render(){
  frame=0;
  if(!c.isConnected)return;
  const ww=Math.max(165,Math.min(650,Math.round(stage.clientWidth*.78))), hh=Math.max(120,Math.round(ww*stage.clientHeight/Math.max(stage.clientWidth,1)));
  if(w!==ww||h!==hh){
   w=c.width=ww;h=c.height=hh;depth=new Float32Array(w*h);
   img=ctx.createImageData(w,h);bg=new Uint8ClampedArray(w*h*4);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=4*(y*w+x),l=Math.max(0,15-((x/w-.42)**2+(y/h-.30)**2)*30);bg[k]=17+l;bg[k+1]=27+l;bg[k+2]=31+l;bg[k+3]=255;}
  }
  img.data.set(bg); depth.fill(Infinity);
  const ca=Math.cos(yaw),sa=Math.sin(yaw),cb=Math.cos(pitch),sb=Math.sin(pitch),focal=Math.min(w,h)*1.29*zoom;
  for(let k=0,j=0;k<v.length;k+=3,j++){
   const a=v[k], b=v[k+1], c=v[k+2], x=ca*a-sa*c,g=sa*a+ca*c,y=cb*b-sb*g,z=4.35-(sb*b+cb*g);
   xv[j]=x;yv[j]=y;zv[j]=z;Cx[j]=w*.5+focal*x/z;Cy[j]=h*.5-focal*y/z;
  }
  const data=img.data;
  for(let j=0;j<f.length;j+=4){
   const a=f[j+1],b=f[j+2],c=f[j+3],x0=Cx[a],y0=Cy[a],dx=Cx[b]-x0,dy=Cy[b]-y0,ex=Cx[c]-x0,ey=Cy[c]-y0,det=dx*ey-dy*ex;
   if(!Number.isFinite(det)||Math.abs(det)<.07)continue;
   const lx=Math.max(0,Math.floor(Math.min(x0,Cx[b],Cx[c]))),ux=Math.min(w-1,Math.ceil(Math.max(x0,Cx[b],Cx[c])));
   const ly=Math.max(0,Math.floor(Math.min(y0,Cy[b],Cy[c]))),uy=Math.min(h-1,Math.ceil(Math.max(y0,Cy[b],Cy[c])));
   if(lx>ux||ly>uy)continue;
   const Ux=xv[b]-xv[a],Uy=yv[b]-yv[a],Uz=zv[b]-zv[a],Vx=xv[c]-xv[a],Vy=yv[c]-yv[a],Vz=zv[c]-zv[a];
   const nx=Uy*Vz-Uz*Vy,ny=Uz*Vx-Ux*Vz,nz=Ux*Vy-Uy*Vx,D=Math.hypot(nx,ny,nz)||1;
   const side=det>0?1:-1, shade=.47+.49*Math.max(0,side*(nx*(-.38)+ny*.66-nz*.65)/D);
   const col=palette[f[j]], R=col[0]*shade,G=col[1]*shade,B=col[2]*shade;
   const ix=ey/det,jx=-dy/det, iz=-ex/det,jz=dx/det, da=zv[b]-zv[a],db=zv[c]-zv[a];
   for(let y=ly;y<=uy;y++){
    let u=(lx+.5-x0)*ix+(y+.5-y0)*iz,t=(lx+.5-x0)*jx+(y+.5-y0)*jz,k=y*w+lx;
    for(let x=lx;x<=ux;x++,k++,u+=ix,t+=jx)if(u>=-.0001&&t>=-.0001&&u+t<=1.0001){const z=zv[a]+da*u+db*t;if(z<depth[k]){depth[k]=z;const p=k*4;data[p]=R;data[p+1]=G;data[p+2]=B;}}
   }
  }
  ctx.putImageData(img,0,0);
 }
 const ping=()=>{if(!frame)frame=requestAnimationFrame(render);};
 const change=(dx,dy)=>{yaw+=dx*.012; pitch=Math.max(-1.55,Math.min(1.55,pitch+dy*.012));ping();};
 c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);held=[e.clientX,e.clientY]; c.focus();});
 c.addEventListener('pointermove',e=>{if(!held)return;change(e.clientX-held[0],e.clientY-held[1]);held=[e.clientX,e.clientY];});
 for(const n of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(n,()=>{held=null;});
 const magnify=d=>{zoom=Math.min(4.5,Math.max(.35,zoom*d));ping();};
 c.addEventListener('wheel',e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0013));},{passive:false});
 c.addEventListener('keydown',e=>{switch(e.key){case 'ArrowLeft':change(-12,0);break;case 'ArrowRight':change(12,0);break;case 'ArrowUp':change(0,-12);break;case 'ArrowDown':change(0,12);break;case '+':case '=':magnify(1.13);break;case '-':magnify(.884);break;default:return;}e.preventDefault();});
 const ro=new ResizeObserver(ping);ro.observe(stage);render();
 return {reset(){yaw=base[0]*rad;pitch=(90-base[1])*rad;zoom=1;ping();},dispose(){ro.disconnect();if(frame)cancelAnimationFrame(frame);c.remove();}};
}
