import fs from 'fs'; 
const R = new URL('../../node_modules/', import.meta.url).pathname; // reads a car model: { 'body.paint': { p, idx } }
globalThis.self=globalThis;
export const THREE=await import(R+'three/build/three.module.js');
const { GLTFLoader }=await import(R+'three/examples/jsm/loaders/GLTFLoader.js');
const { MeshoptDecoder }=await import(R+'three/examples/jsm/libs/meshopt_decoder.module.js');
export const INDEX=JSON.parse(fs.readFileSync(decodeURI(R)+'../src/carindex.json'));
export async function read(f){ const b=fs.readFileSync(decodeURI(R)+'../../assets/cars/'+f+'.glb'); const l=new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
 const gl=await l.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),''); gl.scene.updateMatrixWorld(true); const out={}, v=new THREE.Vector3();
 gl.scene.traverse(o=>{ if(!o.isMesh)return; const P=o.geometry.attributes.position,p=new Float32Array(P.count*3); for(let i=0;i<P.count;i++) v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld).toArray(p,i*3);
  const name=gl.parser.json.nodes[gl.parser.associations.get(o)?.nodes]?.name||o.name; out[name]={p,idx:o.geometry.index?Array.from(o.geometry.index.array):Array.from({length:P.count},(_,i)=>i),attrs:Object.keys(o.geometry.attributes)}; }); return out; }
export function comps(m,eps=2e-3){ const n=m.p.length/3,par=Int32Array.from({length:n},(_,i)=>i),f=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i}; const h=new Map();
 for(let i=0;i<n;i++){const k=[0,1,2].map(j=>Math.round(m.p[i*3+j]/eps)).join(); if(h.has(k))par[f(i)]=f(h.get(k)); else h.set(k,i);}
 for(let t=0;t<m.idx.length;t+=3){par[f(m.idx[t])]=f(m.idx[t+1]);par[f(m.idx[t+1])]=f(m.idx[t+2]);}
 const C=new Map(); for(let t=0;t<m.idx.length;t+=3){const r=f(m.idx[t]);let c=C.get(r);if(!c)C.set(r,c={n:0,a:0,lo:[9,9,9],hi:[-9,-9,-9]});c.n++;const q=[0,1,2].map(k=>[0,1,2].map(j=>m.p[m.idx[t+k]*3+j]));for(const v of q)for(let j=0;j<3;j++){c.lo[j]=Math.min(c.lo[j],v[j]);c.hi[j]=Math.max(c.hi[j],v[j]);}
  const u=q[1].map((x,j)=>x-q[0][j]),w=q[2].map((x,j)=>x-q[0][j]);c.a+=Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])/2;} return [...C.values()].sort((a,b)=>b.a-a.a); }
