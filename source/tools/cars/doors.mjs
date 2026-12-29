// outlines of the doors as seen from the side: [z, y] ... -> source/src/cardoors.json ; draws them for checking
import {read,comps,INDEX} from './glbread.mjs'; import fs from 'fs';
const S=.005, r3=v=>Math.round(v*1e3)/1e3;
function contour(tris){ let z0=9,z1=-9,y0=9,y1=-9; for(const t of tris)for(const [z,y] of t){z0=Math.min(z0,z);z1=Math.max(z1,z);y0=Math.min(y0,y);y1=Math.max(y1,y);} z0-=.03;y0-=.03;const w=Math.ceil((z1-z0+.03)/S),h=Math.ceil((y1-y0+.03)/S); let m=new Uint8Array(w*h);
 for(const t of tris){const P=t.map(([z,y])=>[(z-z0)/S,(y-y0)/S]);const d=(P[1][1]-P[2][1])*(P[0][0]-P[2][0])+(P[2][0]-P[1][0])*(P[0][1]-P[2][1]);if(Math.abs(d)<1e-9)continue;for(let y=Math.floor(Math.min(...P.map(a=>a[1])));y<=Math.max(...P.map(a=>a[1]))+1;y++)for(let x=Math.floor(Math.min(...P.map(a=>a[0])));x<=Math.max(...P.map(a=>a[0]))+1;x++){const a=((P[1][1]-P[2][1])*(x-P[2][0])+(P[2][0]-P[1][0])*(y-P[2][1]))/d,b=((P[2][1]-P[0][1])*(x-P[2][0])+(P[0][0]-P[2][0])*(y-P[2][1]))/d;if(a>-.03&&b>-.03&&1-a-b>-.03)m[y*w+x]=1;}}
 const mor=(m,R,v)=>{const o=m.slice();for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(m[y*w+x]===v)for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){const X=x+i,Y=y+j;if(X>=0&&Y>=0&&X<w&&Y<h)o[Y*w+X]=v;}return o;};
 m=mor(mor(m,5,1),5,0); // closes the gap between glass and frame
 // biggest blob, then its outer edge (Moore walk)
 const lab=new Int32Array(w*h);let best=0,bn=0,n=0;for(let i=0;i<w*h;i++)if(m[i]&&!lab[i]){n++;let c=0;const q=[i];lab[i]=n;while(q.length){const k=q.pop();c++;for(const j of[k-1,k+1,k-w,k+w])if(m[j]&&!lab[j]){lab[j]=n;q.push(j);}}if(c>bn){bn=c;best=n;}}
 const on=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&lab[y*w+x]===best; let s=0;while(lab[s]!==best)s++; const st=[s%w,(s/w)|0],D=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]; let c=st,dir=0;const out=[];do{out.push([z0+c[0]*S,y0+c[1]*S]);let k=0;for(;k<8;k++){const e=(dir+6+k)%8;if(on(c[0]+D[e][0],c[1]+D[e][1])){c=[c[0]+D[e][0],c[1]+D[e][1]];dir=e;break;}}if(k===8)break;}while((c[0]!==st[0]||c[1]!==st[1])&&out.length<9999);
 const dp=(a,e)=>{if(a.length<3)return a;const[p,q]=[a[0],a[a.length-1]],l=Math.hypot(q[0]-p[0],q[1]-p[1]);let bi=0,bd=0;for(let i=1;i<a.length-1;i++){const d=l<1e-6?Math.hypot(a[i][0]-p[0],a[i][1]-p[1]):Math.abs((q[0]-p[0])*(a[i][1]-p[1])-(q[1]-p[1])*(a[i][0]-p[0]))/l;if(d>bd){bd=d;bi=i;}}return bd<e?[p,q]:[...dp(a.slice(0,bi+1),e).slice(0,-1),...dp(a.slice(bi),e)];};
 const half=out.length>>1; return [...dp(out.slice(0,half+1),.008).slice(0,-1),...dp(out.slice(half),.008)].map(p=>p.map(r3)); }
const tri=(m,o=[0,0,0],keep=()=>1)=>{const a=[];for(let t=0;t<m.idx.length;t+=3){const q=[0,1,2].map(i=>[0,1,2].map(j=>m.p[m.idx[t+i]*3+j]+o[j]));if(keep(q))a.push(q.map(v=>[v[2],v[1]]));}return a;};
// traced from the side views, in pixels of those pictures: [K, z0, y at the top, points]
const px=(K,z0,yt,oy,a)=>a.map(([x,y])=>[r3(x/K+z0),r3(yt-(y-oy)/K)]);
const T={
 hatch:{R:px(260,-1.6,1.7,0,[[147,70],[158,61],[300,58],[322,62],[333,110],[345,165],[358,200],[357,353],[205,352],[200,318],[186,282],[165,250],[137,228],[96,216],[97,182],[118,152]])},
 patrol:{R:px(260,-1.6,1.7,416,[[113,511],[190,502],[322,499],[332,520],[350,580],[365,625],[371,690],[367,784],[208,778],[196,768],[176,735],[132,674],[92,616],[81,583]])},
 rally:{R:px(260,-1.6,1.7,0,[[148,53],[330,53],[348,152],[354,240],[355,308],[280,300],[146,325],[138,285],[116,245],[86,222],[84,150],[40,146]])},
 suv:{R:px(260,-1.6,1.7,416,[[157,462],[190,457],[333,455],[340,500],[350,580],[349,744],[186,738],[176,700],[156,666],[128,645],[100,634],[80,570],[84,545],[104,528]])},
 offroad:{R:px(260,-1.6,2.0,0,[[218,48],[415,49],[418,155],[430,175],[430,357],[192,357],[150,302],[150,170],[165,60]])},
 luxury:{},
 van:{S:px(200,-1.4,2.6,0,[[105,10],[409,14],[407,458],[103,451]])},
 ambulance:{F:px(200,-1.4,2.6,480,[[434,612],[545,610],[560,618],[600,672],[634,722],[634,820],[612,880],[611,914],[428,914],[430,760]])},
 firetruck:{F:px(200,-1,3.4,0,[[644,104],[818,106],[834,140],[850,270],[872,300],[873,455],[745,455],[720,428],[690,412],[644,408]])},
 elec:{F:px(260,-1.4,1.3,0,[[186,54],[250,46],[337,44],[430,46],[520,84],[545,138],[507,168],[522,205],[549,243],[549,268],[512,286],[300,283],[250,250],[196,208],[184,160]])},
 imag:{F:px(260,-1.4,1.3,338,[[302,394],[400,392],[480,406],[560,428],[640,452],[566,478],[570,520],[532,614],[272,590],[208,485],[262,450]])} };
const J={}; for(const n of new Set([...Object.keys(INDEX),...Object.keys(T)])){ const I=INDEX[n]||{},G=I.door?await read(n+'_hi'):null,o=J[n]={...T[n]};
 if(I.door){ const s=Math.sign(I.door[0]),lim=Math.max(...I.size[1].slice(0,1))-.0; let tr=[]; for(const k of['paint','trim','glass']){const m=G['door.'+k];if(!m)continue; // without the mirror and its arm
   const skin=G['door.paint'];let wide=0;const ys=[];for(let i=0;i<skin.p.length;i+=3)ys.push(Math.abs(skin.p[i]+I.door[0]));ys.sort((a,b)=>a-b);wide=ys[(ys.length*.5)|0]+.07; tr.push(...tri(m,I.door,q=>q.every(v=>Math.abs(v[0])<wide)));}
  o.F=contour(tr); }
 if(!o.R&&I.door){ const parts=[]; for(const k of['paint','glass']){for(const q of comps(G['body.'+k],1e-4)){ if(q.lo[0]>.3&&q.hi[2]<Math.min(...o.F.map(p=>p[0]))+.12&&q.hi[2]-q.lo[2]>.25&&q.hi[1]-q.lo[1]>.3&&q.hi[2]>-.5)parts.push([k,q]);}} if(parts.length&&['sedan','luxury','hyeonmu','bulgasari'].includes(n)){ // rear doors that are pieces of their own in the model
   const a=[];for(const[k,q]of parts){const m=G['body.'+k];a.push(...tri(m,[0,0,0],t=>t.every(v=>[0,1,2].every(j=>v[j]>=q.lo[j]-1e-4&&v[j]<=q.hi[j]+1e-4))));} o.R=contour(a);} }
 console.log(n,Object.entries(o).map(([k,v])=>k+':'+(v.length||v)).join(' ')); }
fs.writeFileSync(new URL('../../src/cardoors.json', import.meta.url), JSON.stringify(J));
