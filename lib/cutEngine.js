/* eslint-disable */
// 배경 지우기 계산 (AI 모델 없이). 물건을 먼저 따고 → 그림자는 따로 → 손으로 고친 자국은 윤곽에 맞춰요
const lin=new Float32Array(256);for(let i=0;i<256;i++){const v=i/255;lin[i]=v<=.04045?v/12.92:((v+.055)/1.055)**2.4}
const f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;
function toLab(d,n,ch){const o=new Float32Array(n*3);for(let i=0;i<n;i++){const r=lin[d[i*ch]],g=lin[d[i*ch+1]],b=lin[d[i*ch+2]];const x=f((.4124*r+.3576*g+.1805*b)/.95047),y=f(.2126*r+.7152*g+.0722*b),z=f((.0193*r+.1192*g+.9505*b)/1.08883);o[i*3]=(116*y-16)*.8;o[i*3+1]=500*(x-y);o[i*3+2]=200*(y-z)}return o}
// ── 최소 자르기 (Boykov–Kolmogorov, 8방향 격자. 테두리 한 칸을 비워 둬요)
function mincut(W,H,cap,tr){const N=W*H,off=[1,-1,W,-W,W+1,-W-1,W-1,-W+1];const T=8,O=9,par=new Int8Array(N).fill(-1),tree=new Uint8Array(N),ts=new Int32Array(N),ds=new Int32Array(N);
 const Q=new Int32Array(N+1),inq=new Uint8Array(N);let qh=0,qt=0,time=0;const act=i=>{if(!inq[i]){inq[i]=1;Q[qt]=i;qt=qt===N?0:qt+1}};
 for(let i=0;i<N;i++)if(tr[i]){tree[i]=tr[i]>0?0:1;par[i]=T;ds[i]=1;act(i)}
 let orph=[],cur=-1;
 for(;;){let i=cur;if(i<0||par[i]<0){i=-1;while(qh!==qt){const k=Q[qh];qh=qh===N?0:qh+1;inq[k]=0;if(par[k]>=0){i=k;break}}if(i<0)break}
  cur=-1;let a=-1,ad=0;const s=tree[i];
  for(let d=0;d<8;d++){const j=i+off[d];if(!(s?cap[j*8+(d^1)]:cap[i*8+d]))continue;if(par[j]<0){tree[j]=s;par[j]=d^1;ts[j]=ts[i];ds[j]=ds[i]+1;act(j)}else if(tree[j]!==s){if(s){a=j;ad=d^1}else{a=i;ad=d}break}else if(ts[j]<=ts[i]&&ds[j]>ds[i]){par[j]=d^1;ts[j]=ts[i];ds[j]=ds[i]+1}}
  time++;if(a<0)continue;cur=i;const b=a+off[ad];
  let m=cap[a*8+ad],k=a;while(par[k]!==T){const p=par[k],q=k+off[p];m=Math.min(m,cap[q*8+(p^1)]);k=q}m=Math.min(m,tr[k]);k=b;while(par[k]!==T){m=Math.min(m,cap[k*8+par[k]]);k+=off[par[k]]}m=Math.min(m,-tr[k]);
  cap[a*8+ad]-=m;cap[b*8+(ad^1)]+=m;
  k=a;while(par[k]!==T){const p=par[k],q=k+off[p];cap[k*8+p]+=m;cap[q*8+(p^1)]-=m;if(!cap[q*8+(p^1)]){par[k]=O;orph.push(k)}k=q}tr[k]-=m;if(!tr[k]){par[k]=O;orph.push(k)}
  k=b;while(par[k]!==T){const p=par[k],q=k+off[p];cap[q*8+(p^1)]+=m;cap[k*8+p]-=m;if(!cap[k*8+p]){par[k]=O;orph.push(k)}k=q}tr[k]+=m;if(!tr[k]){par[k]=O;orph.push(k)}
  for(let h=0;h<orph.length;h++){const o=orph[h],t=tree[o];let best=1e9,bp=-1;
   for(let d=0;d<8;d++){const j=o+off[d];if(!(t?cap[o*8+d]:cap[j*8+(d^1)])||tree[j]!==t||par[j]<0)continue;let x=0,q=j;for(;;){if(ts[q]===time){x+=ds[q];break}x++;const p=par[q];if(p===T){ts[q]=time;ds[q]=1;break}if(p===O||p<0){x=1e9;break}q+=off[p]}
    if(x<1e9){if(x<best){best=x;bp=d}q=j;while(ts[q]!==time){ts[q]=time;ds[q]=x--;q+=off[par[q]]}}}
   if(bp>=0){par[o]=bp;ts[o]=time;ds[o]=best+1}else{for(let d=0;d<8;d++){const j=o+off[d];if(tree[j]!==t||par[j]<0)continue;if(t?cap[o*8+d]:cap[j*8+(d^1)])act(j);if(par[j]<8&&par[j]===(d^1)){par[j]=O;orph.push(j)}}par[o]=-1}}
  orph=[]}
 const out=new Uint8Array(N);for(let i=0;i<N;i++)out[i]=par[i]>=0&&tree[i]===0?1:0;return out}
// ── 색 묶음 (GMM, 전체 공분산)
function gmm(L,idx,K,wt){const n=idx.length;K=Math.min(K,Math.max(1,n>>3));const step=Math.max(1,Math.floor(n/6000)),I=[];for(let i=0;i<n;i+=step)I.push(idx[i]);const c=[[L[I[0]*3],L[I[0]*3+1],L[I[0]*3+2]]];const D=(i,o)=>(L[i*3]-o[0])**2+(L[i*3+1]-o[1])**2+(L[i*3+2]-o[2])**2;
 let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;const md=I.map(i=>D(i,c[0]));while(c.length<K){let s=0;for(const v of md)s+=v;let r=rnd()*s,k=0;while(k<md.length-1&&(r-=md[k])>0)k++;const o=[0,1,2].map(a=>L[I[k]*3+a]);c.push(o);I.forEach((i,j)=>{md[j]=Math.min(md[j],D(i,o))})}
 const as=new Int8Array(I.length);let S;for(let r=0;r<7;r++){S=c.map(()=>new Float64Array(10));I.forEach((i,j)=>{let b=0,bd=1/0;for(let k=0;k<K;k++){const d=D(i,c[k]);if(d<bd){bd=d;b=k}}as[j]=b;const t=S[b],x=L[i*3],y=L[i*3+1],z=L[i*3+2];t[0]++;t[1]+=x;t[2]+=y;t[3]+=z;t[4]+=x*x;t[5]+=x*y;t[6]+=x*z;t[7]+=y*y;t[8]+=y*z;t[9]+=z*z});S.forEach((t,k)=>{if(t[0])c[k]=[t[1]/t[0],t[2]/t[0],t[3]/t[0]]})}
 const M=[];S.forEach((t,k)=>{if(t[0]<4)return;const[x,y,z]=c[k],n=t[0],a=t[4]/n-x*x+3,b=t[5]/n-x*y,e=t[6]/n-x*z,g=t[7]/n-y*y+2,h=t[8]/n-y*z,q=t[9]/n-z*z+2;const d=a*(g*q-h*h)-b*(b*q-h*e)+e*(b*h-g*e);M.push([x,y,z,(g*q-h*h)/d,(e*h-b*q)/d,(b*h-e*g)/d,(a*q-e*e)/d,(b*e-a*h)/d,(a*g-b*b)/d,Math.log(n/I.length)-.5*Math.log(d)])});
 return(i,Z=L)=>{let s=1e9;for(const m of M){const x=Z[i*3]-m[0],y=Z[i*3+1]-m[1],z=Z[i*3+2]-m[2];const v=.5*(m[3]*x*x+m[6]*y*y+m[8]*z*z)+m[4]*x*y+m[5]*x*z+m[7]*y*z-m[9];if(v<s)s=v}return s}}
function resize(d,w,h,ch,W,H){const o=new Float32Array(W*H*ch);const sx=w/W,sy=h/H;for(let Y=0;Y<H;Y++)for(let X=0;X<W;X++){if(sx>1){const x0=Math.floor(X*sx),x1=Math.max(x0+1,Math.min(w,Math.floor((X+1)*sx))),y0=Math.floor(Y*sy),y1=Math.max(y0+1,Math.min(h,Math.floor((Y+1)*sy)));const k=(x1-x0)*(y1-y0);for(let c=0;c<ch;c++){let s=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)s+=d[(y*w+x)*ch+c];o[(Y*W+X)*ch+c]=s/k}}else{const fx=Math.max(0,Math.min(w-1.001,(X+.5)*sx-.5)),fy=Math.max(0,Math.min(h-1.001,(Y+.5)*sy-.5)),x=fx|0,y=fy|0,a=fx-x,b=fy-y,x2=Math.min(w-1,x+1),y2=Math.min(h-1,y+1);for(let c=0;c<ch;c++)o[(Y*W+X)*ch+c]=(d[(y*w+x)*ch+c]*(1-a)+d[(y*w+x2)*ch+c]*a)*(1-b)+(d[(y2*w+x)*ch+c]*(1-a)+d[(y2*w+x2)*ch+c]*a)*b}}return o}
const box=(a,w,h,r)=>{const o=new Float32Array(w*h),t=new Float32Array(w*h);for(let y=0;y<h;y++){let s=0;for(let x=-r;x<w;x++){if(x+r<w)s+=a[y*w+x+r];if(x-r-1>=0)s-=a[y*w+x-r-1];if(x>=0)t[y*w+x]=s/(Math.min(w-1,x+r)-Math.max(0,x-r)+1)}}for(let x=0;x<w;x++){let s=0;for(let y=-r;y<h;y++){if(y+r<h)s+=t[(y+r)*w+x];if(y-r-1>=0)s-=t[(y-r-1)*w+x];if(y>=0)o[y*w+x]=s/(Math.min(h-1,y+r)-Math.max(0,y-r)+1)}}return o};
const soft=(a,w,h,r)=>box(box(box(a,w,h,r),w,h,r),w,h,r);
function parts(m,w,h,v){const n=w*h,id=new Int32Array(n).fill(-1),L=[],q=new Int32Array(n);for(let i=0;i<n;i++){if(id[i]>=0||m[i]!==v)continue;let a=0,b=1;q[0]=i;id[i]=L.length;let rim=false;while(a<b){const j=q[a++],x=j%w;if(x===0||x===w-1||j<w||j>=n-w)rim=true;if(x&&id[j-1]<0&&m[j-1]===v){id[j-1]=id[i];q[b++]=j-1}if(x<w-1&&id[j+1]<0&&m[j+1]===v){id[j+1]=id[i];q[b++]=j+1}if(j>=w&&id[j-w]<0&&m[j-w]===v){id[j-w]=id[i];q[b++]=j-w}if(j<n-w&&id[j+w]<0&&m[j+w]===v){id[j+w]=id[i];q[b++]=j+w}}L.push({n:b,rim})}return{id,L}}
// ── 이웃 사이 이어짐
function solve(L,w,h,un,gam){const W=w+2,H=h+2,cap=new Int32Array(W*H*8),tr=new Int32Array(W*H);const dd=(i,j)=>(L[i*3]-L[j*3])**2+(L[i*3+1]-L[j*3+1])**2+(L[i*3+2]-L[j*3+2])**2;let s=0,c=0;for(let y=0;y<h;y++)for(let x=0;x<w-1;x++){s+=dd(y*w+x,y*w+x+1);c++}const be=1/(2*s/c+.5);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,I=(y+1)*W+x+1;tr[I]=Math.round(Math.max(-1e6,Math.min(1e6,un[i]*64)));const e=(X,Y,d,o,l)=>{if(X<0||X>=w||Y>=h)return;const v=Math.round(64*(gam*l*Math.exp(-be*dd(i,Y*w+X))+.4));cap[I*8+d]=v;cap[(I+o)*8+(d^1)]=v};e(x+1,y,0,1,1);e(x,y+1,2,W,1);e(x+1,y+1,4,W+1,.7);e(x-1,y+1,6,W-1,.7)}
 const r=mincut(W,H,cap,tr),o=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)o[y*w+x]=r[(y+1)*W+x+1];return o}
const pick=(m,v)=>{const o=[];for(let i=0;i<m.length;i++)if(m[i]===v)o.push(i);return o};
export class Cut{
 constructor(d,w,h){ // d: RGBA
  this.d=d;this.w=w;this.h=h;const k=Math.min(1,256/Math.max(w,h));this.sw=Math.round(w*k);this.sh=Math.round(h*k);const s=resize(d,w,h,4,this.sw,this.sh);this.sd=Uint8ClampedArray.from(s);this.L=toLab(this.sd,this.sw*this.sh,4);
  const k2=Math.min(1,900/Math.max(w,h));this.mw=Math.round(w*k2);this.mh=Math.round(h*k2);this.md=k2===1?d:Uint8ClampedArray.from(resize(d,w,h,4,this.mw,this.mh));this.ML=toLab(this.md,this.mw*this.mh,4)}
 auto(){const{sw:w,sh:h,L}=this,m=w*h,B=Math.round(Math.min(w,h)*.03);
  const cen=i=>{const x=(i%w)/w-.5,y=((i/w)|0)/h-.52;return x*x/.1+y*y/.13};const edge=i=>{const x=i%w,y=(i/w)|0;return x<B||x>=w-B||y<B};
  // 가장자리에서 멀고 가장자리와 색이 다른 곳부터 물건으로 봐요
  let fg=new Uint8Array(m);for(let i=0;i<m;i++)fg[i]=cen(i)<1?1:0;
  let pf,pb;for(let r=0;r<6;r++){const I=pick(fg,1),O=pick(fg,0);if(I.length<50||O.length<50)break;pf=gmm(L,I,7);pb=gmm(L,O,8);const un=new Float32Array(m);for(let i=0;i<m;i++)un[i]=edge(i)?-1e6:Math.max(-20,Math.min(20,pb(i)-pf(i)))+.6*(1-Math.min(3,cen(i)));const nx=solve(L,w,h,un,48);let same=0;for(let i=0;i<m;i++)same+=nx[i]===fg[i];fg=nx;if(same>m*.998)break}
  if(pf)for(let i=0;i<m;i++)if(edge(i)&&!fg[i]){const x=Math.max(B,Math.min(w-B-1,i%w)),y=Math.max(B,(i/w)|0);if(fg[y*w+x]&&pf(i)<pb(i))fg[i]=1}
  let p=parts(fg,w,h,1);const mx=Math.max(1,...p.L.map(v=>v.n));for(let i=0;i<m;i++)if(fg[i]&&p.L[p.id[i]].n<mx/8)fg[i]=0;
  this.holes(fg);this.gaps(fg,pf,pb);this.floor(fg);return this.tidy(fg)}
 // 안쪽 구멍: 글자나 무늬가 있으면 물건의 일부(라벨), 밋밋하면 진짜 뚫린 곳(손잡이)
 holes(fg){const{sw:w,sh:h,L}=this,m=w*h,p=parts(fg,w,h,0);const S=p.L.map(()=>[0,0]);for(let i=0;i<m;i++){const k=p.id[i];if(k<0||p.L[k].rim)continue;const x=i%w;if(x<2||x>w-3||i<2*w||i>=m-2*w)continue;let inn=true;for(const o of[-2,2,-2*w,2*w])if(p.id[i+o]!==k)inn=false;if(!inn)continue;const g=Math.abs(L[(i+1)*3]-L[(i-1)*3])+Math.abs(L[(i+w)*3]-L[(i-w)*3]);S[k][0]++;S[k][1]+=g>5?1:0}
  p.L.forEach((v,k)=>{if(v.rim)return;const t=S[k][1]/Math.max(1,S[k][0]);v.fill=v.n<m*.0015||(S[k][0]>8&&t>.12);});for(let i=0;i<m;i++){const k=p.id[i];if(k>=0&&p.L[k].fill)fg[i]=1}}
 // 손잡이 안쪽처럼 물건에 둘러싸인 배경: 색이 배경 쪽이고 밋밋하고 둘레가 또렷한 곳
 gaps(fg,pf,pb){const{sw:w,sh:h,L}=this,m=w*h;const c=new Uint8Array(m);for(let i=0;i<m;i++)c[i]=fg[i]&&pb(i)<pf(i)-.5?1:0;const p=parts(c,w,h,1);const T=p.L.map(()=>[0,0,0,0]);const g=i=>Math.hypot(L[(i+1)*3]-L[(i-1)*3],L[(i+w)*3]-L[(i-w)*3]);for(let i=w;i<m-w;i++){const k=p.id[i],x=i%w;if(k<0||x<1||x>w-2)continue;let rim=false;for(const o of[-1,1,-w,w])if(p.id[i+o]!==k)rim=true;const t=T[k];if(rim){t[2]++;t[3]+=Math.min(20,Math.max(g(i),g(Math.min(m-w-2,i+1))))}else{t[0]++;t[1]+=g(i)>4?1:0}}
  p.L.forEach((v,k)=>{const t=T[k];if(v.n<m*.004)return;const tx=t[1]/Math.max(1,t[0]),ed=t[3]/Math.max(1,t[2]);v.open=v.n<m*.06&&tx<.08&&ed>3.9;});for(let i=0;i<m;i++){const k=p.id[i];if(k>=0&&p.L[k].open)fg[i]=0}
  p.L.forEach((v,k)=>{if(!v.open)return;const st=Uint8Array.from(p.id,q=>q===k?1:0);const o=this.grow(fg,st,0,.012,1);let c=0;for(let i=0;i<m;i++)c+=o[i]!==fg[i];if(c<v.n*.6)for(let i=0;i<m;i++)fg[i]=o[i]})}
 // 바닥에 낮게 퍼진 그림자 · 빛 무늬: 물건 몸통의 폭 밖으로 나온 낮은 꼬리
 floor(fg){const{sw:w,sh:h}=this;let y0=h,y1=0;const R=[];for(let y=0;y<h;y++){let a=-1,b=-1;for(let x=0;x<w;x++)if(fg[y*w+x]){if(a<0)a=x;b=x}R.push([a,b]);if(a>=0){y0=Math.min(y0,y);y1=y}}const H=y1-y0;if(H<20)return;
  const mid=[];for(let y=Math.round(y0+H*.55);y<y0+H*.85;y++)if(R[y][0]>=0)mid.push(R[y]);if(!mid.length)return;const q=(k,t)=>mid.map(v=>v[k]).sort((a,b)=>a-b)[Math.floor((mid.length-1)*t)];const l=q(0,.1),r=q(1,.9),wd=r-l;const steady=q(1,.9)-q(1,.1)<wd*.12&&q(0,.9)-q(0,.1)<wd*.12;let on=0,all=0;for(let y=Math.round(y0+H*.5);y<y0+H*.85;y++){if(R[y][0]<0)continue;for(let x=R[y][0];x<=R[y][1];x++){all++;on+=fg[y*w+x]}}if(on<all*.93)return; // 사이가 비어 있으면 물건이 여럿이거나 다리예요
  let wmax=0;for(const v of R)wmax=Math.max(wmax,v[1]-v[0]);if(!steady||wmax>wd*1.35)return; // 몸통이 곧은 물건(병 · 컵 · 봉투)만
  for(let y=Math.round(y0+H*.8);y<h;y++)for(let x=0;x<w;x++)if(x<l-wd*.04||x>r+wd*.04)fg[y*w+x]=0;
  // 옆선이 자로 그은 듯 곧을 때만 (빵 · 천은 건드리지 않아요)
  const rows=[];for(let y=Math.round(y0+H*.45);y<y0+H*.82;y++)if(R[y][0]>=0)rows.push([y,R[y][0],R[y][1]]);const bend=k=>{const n=rows.length;let a=0,b=0,c=0,e=0;for(const v of rows){a+=v[0];b+=v[k];c+=v[0]*v[0];e+=v[0]*v[k]}const g=(n*e-a*b)/(n*c-a*a||1),q=(b-g*a)/n;let z=0;for(const v of rows)z+=(v[k]-g*v[0]-q)**2;return Math.sqrt(z/n)};this.bend=[bend(1)/wd,bend(2)/wd];if(rows.length<10||Math.max(...this.bend)>.014)return;
  const c2=l+r,bot=new Int32Array(w).fill(-1);for(let x=0;x<w;x++)for(let y=h-1;y>=y0;y--)if(fg[y*w+x]){bot[x]=y;break}
  const b2=bot.slice();for(let x=0;x<w;x++){const q=Math.round(c2-x);if(q<0||q>=w||b2[q]<y0+H*.75)continue;for(let y=Math.round(b2[q]+Math.max(1,H*.012));y<=b2[x];y++)fg[y*w+x]=0}
  for(let y=Math.round(y0+H*.8);y<h;y++){let a=-1,b=-1;for(let x=0;x<w;x++)if(fg[y*w+x]){if(a<0)a=x;b=x}if(a<0)continue;const k=wd*.025;for(let x=a;x<=b;x++)if(x>c2-a+k||x<c2-b-k)fg[y*w+x]=0}}
 tidy(fg){return fg}
 // 손으로 고치기: s={p:[x,y,...] 너비를 1로, r, cut, lasso, snap}
 start(){const fg=this.auto();return{fg,base:fg,ex:null}}
 apply(S,s){const{sw,sh,mw,mh}=this,to=s.cut?0:1;const fg=this.edit(S.fg,s);
  if(s.snap){const base=S.base.slice();let ex=S.ex;for(let i=0;i<fg.length;i++)if(fg[i]!==S.fg[i])base[i]=fg[i];if(ex){ex=ex.slice();for(let i=0;i<ex.length;i++)if(ex[i]<2){const k=Math.min(sh-1,((i/mw)|0)*sh/mh|0)*sw+Math.min(sw-1,(i%mw)*sw/mw|0);if(fg[k]!==S.fg[k])ex[i]=2}}return{fg,base,ex}}
  const ex=S.ex?S.ex.slice():new Uint8Array(mw*mh).fill(2),st=this.raster(s,mw,mh);for(let i=0;i<ex.length;i++)if(st[i])ex[i]=to;return{fg,base:S.base,ex}}
 raster(s,w,h){const st=new Uint8Array(w*h);
  if(s.lasso){const P=s.p;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const X=(x+.5)/w,Y=(y+.5)/w;let c=false;for(let i=0,j=P.length-2;i<P.length;j=i,i+=2)if(P[i+1]>Y!==P[j+1]>Y&&X<(P[j]-P[i])*(Y-P[i+1])/(P[j+1]-P[i+1])+P[i])c=!c;if(c)st[y*w+x]=1}}
  else{const r=Math.max(s.r*w*(s.snap?.55:1),.8);for(let i=0;i<s.p.length;i+=2){const x0=s.p[i]*w,y0=s.p[i+1]*w,x1=(s.p[i+2]??s.p[i])*w,y1=(s.p[i+3]??s.p[i+1])*w;const xa=Math.max(0,Math.floor(Math.min(x0,x1)-r)),xb=Math.min(w-1,Math.ceil(Math.max(x0,x1)+r)),ya=Math.max(0,Math.floor(Math.min(y0,y1)-r)),yb=Math.min(h-1,Math.ceil(Math.max(y0,y1)+r));const dx=x1-x0,dy=y1-y0,l=dx*dx+dy*dy||1;for(let y=ya;y<=yb;y++)for(let x=xa;x<=xb;x++){const t=Math.max(0,Math.min(1,((x+.5-x0)*dx+(y+.5-y0)*dy)/l));if(Math.hypot(x+.5-x0-t*dx,y+.5-y0-t*dy)<=r)st[y*w+x]=1}}}
  return st}
 edit(fg,s){const{sw:w,sh:h,L}=this,m=w*h,st=this.raster(s,w,h);const to=s.cut?0:1,out=fg.slice();
  if(!s.snap){for(let i=0;i<m;i++)if(st[i])out[i]=to;return out}
  if(s.lasso){ // 올가미 안에서만 물건을 찾아요: 바깥 띠의 색 = 배경
   const near=box(Float32Array.from(st),w,h,Math.round(w*.05));const O=[],I=[];for(let i=0;i<m;i++){if(!st[i]&&near[i]>.02&&fg[i]!==to)O.push(i);if(st[i]&&fg[i]!==to)I.push(i)}if(O.length<30||I.length<10){for(let i=0;i<m;i++)if(st[i])out[i]=to;return out}
   const pb=gmm(L,O,5);let cur=st.slice();for(let r=0;r<4;r++){let J=I.filter(i=>cur[i]);if(r===0){const v=I.map(i=>pb(i)).sort((a,b)=>a-b),t=v[Math.floor(v.length*.45)];J=I.filter(i=>pb(i)>=t)}if(J.length<10)break;const pf=gmm(L,J,5);const un=new Float32Array(m);for(let i=0;i<m;i++)un[i]=!st[i]?-1e6:fg[i]===to?1e6:Math.max(-20,Math.min(20,pb(i)-pf(i)))+.8;cur=solve(L,w,h,un,40)}
   for(let i=0;i<m;i++)if(cur[i]&&st[i])out[i]=to;return out}
  return this.grow(fg,st,to,s.r,s.cut?.5:1.7)}
 // 붓: 칠한 곳과 이어진 비슷한 부분까지 윤곽에 맞춰 넓혀요
 grow(fg,st,to,sr,far){const{sw:w,sh:h,L}=this,m=w*h,out=fg.slice();const S=pick(st,1);if(!S.length)return out;const ps=gmm(L,S,Math.min(4,1+(S.length>>6)));const other=[];const same=[];for(let i=0;i<m;i++)if(!st[i]&&fg[i]===to)same.push(i);
  const v=S.map(ps).sort((a,b)=>a-b),lim=v[Math.floor(v.length*.9)]+5;for(let i=0;i<m;i++)if(!st[i]&&fg[i]!==to&&ps(i)>lim)other.push(i);const po=other.length>40?gmm(L,other,8):()=>12;
  // 칠한 곳에서의 거리 (색이 바뀌면 멀어져요)
  const D=new Float32Array(m).fill(1e9);for(const i of S)D[i]=0;const go=(i,j)=>{const c=Math.sqrt((L[i*3]-L[j*3])**2+(L[i*3+1]-L[j*3+1])**2+(L[i*3+2]-L[j*3+2])**2);const v=D[j]+1+c*1.3;if(v<D[i])D[i]=v};for(let r=0;r<3;r++){for(let i=0;i<m;i++){const x=i%w;if(x)go(i,i-1);if(i>=w)go(i,i-w)}for(let i=m-1;i>=0;i--){const x=i%w;if(x<w-1)go(i,i+1);if(i<m-w)go(i,i+w)}}
  const rr=sr*w,un=new Float32Array(m);for(let i=0;i<m;i++)un[i]=st[i]?1e6:fg[i]===to?.0:Math.max(-15,Math.min(15,po(i)-ps(i)))-Math.max(0,D[i]-rr*2)/(w*.045*far)-.6;
  // 이미 같은 편인 곳은 바꾸지 않아요
  const got=solve(L,w,h,un,30);const ok=new Uint8Array(m);for(let i=0;i<m;i++)ok[i]=st[i]||(got[i]&&fg[i]!==to)?1:0;const p=parts(ok,w,h,1),hit=new Set();for(const i of S)hit.add(p.id[i]);for(let i=0;i<m;i++)if(ok[i]&&hit.has(p.id[i]))out[i]=to;
  const e=parts(out,w,h,to?0:1);for(let i=0;i<m;i++)if(out[i]!==to&&e.L[e.id[i]].n<m*.0006)out[i]=to;return out}
 // 큰 크기에서 윤곽 다시 찾기 → 반투명 가장자리 → 배경색 번짐 빼기
 finish(S){const fg=S.base,ex=S.ex;const{sw,sh,mw:w,mh:h,md:d,ML:L}=this,n=w*h;const up=resize(Float32Array.from(fg),sw,sh,1,w,h);const hard=new Uint8Array(n);for(let i=0;i<n;i++)hard[i]=up[i]>.5?1:0;
  const R=Math.max(3,Math.round(w/sw*1.8));const bl=box(Float32Array.from(hard),w,h,R),un=new Float32Array(n);const wide=box(Float32Array.from(hard),w,h,R*5);
  const I=[],O=[];for(let i=0;i<n;i++){if(bl[i]>.999&&wide[i]<.9)I.push(i);else if(bl[i]<.001&&wide[i]>.06)O.push(i)}
  let fine=hard;if(I.length>100&&O.length>100){const pf=gmm(L,I,8),pb=gmm(L,O,8);for(let i=0;i<n;i++)un[i]=bl[i]>.999?1e6:bl[i]<.001?-1e6:Math.max(-8,Math.min(8,pb(i)-pf(i)))*.8+(bl[i]-.5)*5;fine=solve(L,w,h,un,34)}
  if(ex)for(let i=0;i<n;i++)if(ex[i]<2)fine[i]=ex[i];const P=Float32Array.from(fine),hand=ex?box(Float32Array.from(ex,v=>v<2?1:0),w,h,3):null,P1=ex?box(box(P,w,h,1),w,h,1):null;const G=[0,1,2].map(c=>{const a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=d[i*4+c]/255;return a});const r=Math.max(2,Math.round(w/160));
  const mP=box(P,w,h,r),mI=G.map(g=>box(g,w,h,r)),cI=G.map((g,c)=>{const t=box(g.map((v,i)=>v*P[i]),w,h,r);return t.map((v,i)=>v-mI[c][i]*mP[i])}),V={};for(let a=0;a<3;a++)for(let b=a;b<3;b++){const t=box(G[a].map((v,i)=>v*G[b][i]),w,h,r);V[''+a+b]=t.map((v,i)=>v-mI[a][i]*mI[b][i]+(a===b?1.2e-4:0))}
  const X=[0,1,2,3].map(()=>new Float32Array(n));for(let i=0;i<n;i++){const a=V['00'][i],b=V['01'][i],c=V['02'][i],e=V['11'][i],g=V['12'][i],q=V['22'][i],D=a*(e*q-g*g)-b*(b*q-g*c)+c*(b*g-e*c),x=cI[0][i],y=cI[1][i],z=cI[2][i];const p=((e*q-g*g)*x+(c*g-b*q)*y+(b*g-c*e)*z)/D,s=((c*g-b*q)*x+(a*q-c*c)*y+(b*c-a*g)*z)/D,t=((b*g-c*e)*x+(b*c-a*g)*y+(a*e-b*b)*z)/D;X[0][i]=p;X[1][i]=s;X[2][i]=t;X[3][i]=mP[i]-p*mI[0][i]-s*mI[1][i]-t*mI[2][i]}
  const Y=X.map(v=>box(v,w,h,r)),in1=box(P,w,h,2),A=new Float32Array(n);for(let i=0;i<n;i++){let a=Y[0][i]*G[0][i]+Y[1][i]*G[1][i]+Y[2][i]*G[2][i]+Y[3][i];a=Math.min(1,Math.max(0,(a-.22)/.56));if(in1[i]>.999)a=1;if(in1[i]<.001)a=0;if(hand&&hand[i]>.001)a=P1[i];A[i]=a}
  this.A0=A;this.fine=fine;this.G=G;this.zone=new Map();return this.compose([])}
 // 가장자리 한 곳: {p, r, kind:'hard'|'soft', amt:0~100}. 무거운 계산은 한 번만 해 두고 정도는 바로 바꿔요
 prep(e){if(this.zone.has(e.p))return this.zone.get(e.p);const{mw:w,mh:h,ML:L,fine}=this,n=w*h;const st=this.raster({p:e.p,r:e.r},w,h);let x0=w,x1=0,y0=h,y1=0;for(let i=0;i<n;i++)if(st[i]){const x=i%w,y=(i/w)|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  const pad=Math.round(w*.07);x0=Math.max(0,x0-pad);y0=Math.max(0,y0-pad);x1=Math.min(w-1,x1+pad);y1=Math.min(h-1,y1+pad);const W=x1-x0+1,H=y1-y0+1,m=W*H,id=new Int32Array(m);for(let i=0;i<m;i++)id[i]=(y0+((i/W)|0))*w+x0+i%W;
  const T=Float32Array.from(id,i=>st[i]),F=Float32Array.from(id,i=>fine[i]);const M=box(box(T,W,H,3),W,H,3).map((v,i)=>T[i]?Math.min(1,v*1.6):0);const z={W,H,id,M,F};
  // 섬세하게: 문지른 띠 바로 바깥의 물건 색 · 배경 색과 견줘 가닥을 찾아요
  const I=[],O=[],near=box(T,W,H,pad>>1);const inn=box(F,W,H,2);for(let i=0;i<m;i++){if(near[i]<=0)continue;if(inn[i]>.999&&!T[i])I.push(id[i]);else if(!T[i]&&inn[i]<.001)O.push(id[i])}
  if(I.length<60){const deep=box(F,W,H,5);for(let i=0;i<m;i++)if(deep[i]>.999)I.push(id[i])}if(O.length<60){const deep=box(F,W,H,8);for(let i=0;i<m;i++)if(deep[i]<.001)O.push(id[i])}
  if(I.length>40&&O.length>40){const pb0=gmm(L,O,6);
   // 그늘진 배경도 배경이에요: 배경 색을 어둡게 한 색도 함께 알려 줘요
   const st2=Math.max(1,Math.floor(O.length/1500)),D=[];for(let j=0;j<O.length;j+=st2)for(const f of[.75,.55,.4,.28])for(let c=0;c<4;c++){const v=c<3?this.md[O[j]*4+c]/255:1;D.push(c<3?255*Math.pow(Math.pow(v,2.2)*f,1/2.2):255)}const DL=toLab(Uint8ClampedArray.from(D),D.length/4,4),ps=gmm(DL,Array.from({length:D.length/4},(_,i)=>i),6);const pb=i=>Math.min(pb0(i),ps(i,L)+.8);
   const I2=I.filter(i=>pb(i)>4);let pf=gmm(L,I2.length>I.length*.3?I2:I,6);const raw=new Float32Array(m);
   for(let k=0;k<2;k++){for(let i=0;i<m;i++){const j=id[i],f=pf(j);raw[i]=Math.max(-9,Math.min(9,pb(j)-f))+(F[i]&&ps(j,L)>f+1?3:0)}if(k)break;const more=[];for(let i=0;i<m;i++)if(T[i]&&F[i]&&raw[i]>5)more.push(id[i]);if(more.length>80)pf=gmm(L,I2.concat(more),7)}
   // 물건에서 멀어질수록 조금씩 엄격하게
   const nf=box(box(F,W,H,Math.round(pad*.45)),W,H,Math.round(pad*.45));const sm=box(raw,W,H,1);z.q=raw.map((v,i)=>v*.6+sm[i]*.4+Math.min(1.5,nf[i]*4)-1.2);z.in=box(F,W,H,Math.max(2,Math.round(e.r*w*.25)))}
  this.zone.set(e.p,z);return z}
 // 물건만: 바닥에 붙어 남은 그림자를 찾아요. 1 = 떼어 낼 곳 (손으로 남긴 곳은 건드리지 않아요)
 clean(){if(this.kl&&this.klf===this.fine)return this.kl;const{mw:w,mh:h,ML:L,fine,ex,md}=this,n=w*h;this.klf=this.fine;const kill=new Uint8Array(n);this.kl=new Float32Array(n);
  let x0=w,x1=0,y0=h,y1=0;for(let i=0;i<n;i++)if(fine[i]){const x=i%w,y=(i/w)|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}if(y1<=y0)return this.kl;
  const F=Float32Array.from(fine),D=Math.max(4,Math.round(w*.035)),deep=box(F,w,h,D),near=box(F,w,h,Math.round(w*.05)),low=y0+(y1-y0)*.6,I=[],O=[];for(let i=0;i<n;i++){const y=(i/w)|0;if(y<low-(y1-y0)*.15)continue;if(deep[i]>.999)I.push(i);else if(deep[i]<.001&&near[i]>.001)O.push(i)}
  if(I.length<200||O.length<200)return this.kl;const pf=gmm(L,I,7),pb=gmm(L,O,6);
  const st=Math.max(1,Math.floor(O.length/1500)),S=[];for(let j=0;j<O.length;j+=st)for(const f of[.7,.5,.35,.2,.1])for(let c=0;c<4;c++){const v=c<3?md[O[j]*4+c]/255:1;S.push(c<3?255*Math.pow(Math.pow(v,2.2)*f,1/2.2):255)}const SL=toLab(Uint8ClampedArray.from(S),S.length/4,4),ps=gmm(SL,Array.from({length:S.length/4},(_,i)=>i),6);
  const raw=new Float32Array(n);for(let i=0;i<n;i++)if(fine[i]&&deep[i]<=.999&&((i/w)|0)>=low)raw[i]=Math.max(-8,Math.min(8,Math.min(pb(i),ps(i,L)+.6)-pf(i)));const sm=box(raw,w,h,2);
  // 색만으로는 물건까지 깎여서, 맨 아래에서 물건 모양 밖으로 삐죽 나온 곳만 떼요. 전깃줄처럼 긴 것 · 물건 색이 뚜렷한 것은 남겨요
  const on=new Uint8Array(n),low2=y1-(y1-y0)*.16,U=v=>{const R=Math.max(3,Math.round(w*v));const er=box(F,w,h,R).map(t=>t>.999?1:0);return box(box(er,w,h,R).map(t=>t>.001?1:0),w,h,1)};
  for(const[v,lim]of[[.012,3],[.024,1.2]]){const op=U(v),c=new Uint8Array(n);for(let i=0;i<n;i++)if(fine[i]&&op[i]<.5&&((i/w)|0)>=low2&&!(ex&&ex[i]===1))c[i]=1;const q=parts(c,w,h,1),K=q.L.map(()=>({s:0,n:0,a:w,b:0,t:h,u:0}));for(let i=0;i<n;i++)if(q.id[i]>=0&&c[i]){const k=K[q.id[i]],x=i%w,y=(i/w)|0;k.s+=raw[i];k.n++;k.a=Math.min(k.a,x);k.b=Math.max(k.b,x);k.t=Math.min(k.t,y);k.u=Math.max(k.u,y)}
   for(let i=0;i<n;i++)if(q.id[i]>=0&&c[i]){const k=K[q.id[i]];const len=Math.max(k.b-k.a,k.u-k.t)+1;if(k.n>w*w*.006||len>w*.05&&k.n/len<w*.02)continue;if(k.s/k.n<lim||(sm[i]<-.5))on[i]=1}}
  // 병 · 컵 · 상자처럼 반듯한 물건: 옆선은 직선, 바닥은 완만한 곡선에 맞춰 밖으로 나온 만큼만 떼요
  const wd=x1-x0,H=y1-y0,fit=(X,Y,deg)=>{let W=X.map(()=>1),c;for(let t=0;t<12;t++){const M=[],B=[];for(let a=0;a<=deg;a++){M.push([]);B.push(0);for(let b=0;b<=deg;b++){let v=0;for(let i=0;i<X.length;i++)v+=W[i]*X[i]**(a+b);M[a].push(v)}for(let i=0;i<X.length;i++)B[a]+=W[i]*Y[i]*X[i]**a}for(let a=0;a<=deg;a++)for(let b=a+1;b<=deg;b++){const f=M[b][a]/(M[a][a]||1e-9);for(let k=a;k<=deg;k++)M[b][k]-=f*M[a][k];B[b]-=f*B[a]}c=[];for(let a=deg;a>=0;a--){let v=B[a];for(let k=a+1;k<=deg;k++)v-=M[a][k]*c[k];c[a]=v/(M[a][a]||1e-9)}W=X.map((x,i)=>{const e=Math.abs(Y[i]-c.reduce((s,v,k)=>s+v*x**k,0));return 1/(1+(e/1.2)**4)})}const ok=W.filter(v=>v>.4).length/X.length;return{ok,at:x=>c.reduce((s,v,k)=>s+v*x**k,0)}};
  const edge=(y,d)=>{for(let x=d>0?x0:x1;x>=x0&&x<=x1;x+=d)if(fine[y*w+x])return x;return-1};
  for(const d of[1,-1]){const X=[],Y=[];for(let y=Math.round(y0+H*.55);y<y0+H*.86;y++){const e=edge(y,d);if(e>=0){X.push((y-y0)/H);Y.push(e)}}if(X.length<20)continue;const f=fit(X,Y,1);if(f.ok<.75)continue;let mx=0;const C=[];for(let y=Math.round(y0+H*.8);y<=y1;y++){const e=edge(y,d);if(e<0)continue;const g=f.at((y-y0)/H),o=(g-e)*d;mx=Math.max(mx,o);C.push([y,e,Math.round(g)])}if(mx<1.5||mx>w*.04)continue;for(const[y,e,g]of C)for(let x=e;d>0?x<g:x>g;x+=d)if(!(ex&&ex[y*w+x]===1))on[y*w+x]=1}
  {const X=[],Y=[];let L0=x0,R0=x1;const ym=Math.round(y0+H*.86);L0=edge(ym,1);R0=edge(ym,-1);const bot=x=>{for(let y=y1;y>=y0;y--)if(fine[y*w+x]&&!on[y*w+x])return y;return-1};for(let x=Math.round(L0+(R0-L0)*.08);x<=R0-(R0-L0)*.08;x++){X.push((x-L0)/(R0-L0));Y.push(bot(x))}if(L0>=0&&X.length>30&&!Y.some(y=>y<ym)){const f=fit(X,Y,2);let mx=0;for(let i=0;i<X.length;i++)mx=Math.max(mx,Y[i]-f.at(X[i]));if(f.ok>.6&&mx>1.5&&mx<w*.05)for(let x=L0;x<=R0;x++){const g=Math.round(f.at((x-L0)/(R0-L0)));for(let y=g+1;y<=y1;y++)if(!(ex&&ex[y*w+x]===1)&&fine[y*w+x])on[y*w+x]=1}}}
  const m=box(Float32Array.from(on),w,h,1);const nr=box(Float32Array.from(on),w,h,3);return this.kl=box(m,w,h,1).map((v,i)=>!fine[i]&&nr[i]>.02?1:Math.min(1,v*1.5))}
 compose(edges,shades=[],only=false){this.sb=null;const{mw:w,mh:h,A0,G,ex}=this,n=w*h,A=A0.slice();if(only){const k=this.clean();for(let i=0;i<n;i++)if(k[i])A[i]*=1-k[i]}
  for(const e of edges){const z=this.prep(e),{W,H,id,M,F}=z,m=W*H,t=e.amt/100;let B;
   if(e.kind==='hard'){const rr=Math.max(1,Math.round(t*w*.011));B=box(box(F,W,H,rr),W,H,rr);const k=1/(rr*.9+.6);const gx=new Float32Array(m);for(let i=0;i<m;i++){const x=i%W;const dx=x&&x<W-1?(B[i+1]-B[i-1])/2:0,dy=i>=W&&i<m-W?(B[i+W]-B[i-W])/2:0;gx[i]=Math.hypot(dx,dy)}B=B.map((v,i)=>Math.max(0,Math.min(1,(v-.5)/Math.max(gx[i],k*.25)/1.3+.35)))}
   else if(z.q){const cut=3.8-t*6.4;B=new Float32Array(m);for(let i=0;i<m;i++)B[i]=Math.max(z.in[i]>.999&&z.q[i]>-1.5?1:0,1/(1+Math.exp(-(z.q[i]-cut)*1.7)));
    const on=Uint8Array.from(B,(v,i)=>v>.22||(!M[i]&&F[i])?1:0),p=parts(on,W,H,1),keep=new Set();for(let i=0;i<m;i++)if(p.id[i]>=0&&F[i]&&(z.in[i]>.999||!M[i]))keep.add(p.id[i]);for(let i=0;i<m;i++)if(!keep.has(p.id[i]))B[i]=on[i]?0:B[i]*(p.id[i]<0?.0:1);B=B.map(v=>v<.08?0:v>.93?1:v)}
   else continue;
   for(let i=0;i<m;i++)if(M[i])A[id[i]]=A[id[i]]*(1-M[i])+B[i]*M[i]}
  // 그림자라고 알려 준 곳: 물건 색보다 그늘진 바닥 색에 가까운 부분만 물건에서 빼요 (물건을 스쳐도 안 지워지게)
  for(const e of shades){if(e.kind!=='add')continue;const z=this.prep(e);if(!z.q)continue;const m=z.W*z.H;for(let i=0;i<m;i++)if(z.M[i]){const b=1/(1+Math.exp(-(z.q[i]-3.4)*1.7));A[z.id[i]]*=1-z.M[i]*(1-b)}}
  if(shades.some(e=>e.kind==='add')){const on=Uint8Array.from(A,v=>v>.4?1:0),q=parts(on,w,h,1);let mx=1;for(const v of q.L)mx=Math.max(mx,v.n);const T=new Uint8Array(n);for(const e of shades)if(e.kind==='add'){const z=this.prep(e);z.id.forEach((j,i)=>{if(z.M[i]>.05)T[j]=1})}for(let i=0;i<n;i++)if(T[i]&&A[i]&&(q.id[i]<0?A[i]<.25:q.L[q.id[i]].n<mx*.01))A[i]=0}
  // 가장자리 색: 안쪽 물건 색을 끌어와요
  const s=A.map(a=>a>.96?1:0),k=box(s,w,h,3),C=G.map(g=>box(g.map((v,i)=>v*s[i]),w,h,3)),out=new Uint8ClampedArray(n*4);for(let i=0;i<n;i++){const a=A[i];if(!a)continue;const t=a>.96||k[i]<.02?0:1-a;for(let c=0;c<3;c++)out[i*4+c]=255*(t?G[c][i]*(1-t)+C[c][i]/k[i]*t:G[c][i]);out[i*4+3]=a*255}
  this.A=A;return{out,w,h}}
 // 내보내기: 원래 크기 사진의 색과 결로 다시 그려요. full: RGBA(W×H) → 투명 RGBA
 render(full,W,H,shades=[],so=1){const{mw:w,mh:h,A,G}=this,n=w*h,k=W/w,r=2;const sh=so>0?this.shadow(shades).out:null;
  // 작은 크기에서 '사진 색 → 투명도' 관계를 구해 두고, 큰 사진의 색에 그대로 써요
  const mP=box(A,w,h,r),mI=G.map(g=>box(g,w,h,r)),cI=G.map((g,c)=>{const t=box(g.map((v,i)=>v*A[i]),w,h,r);return t.map((v,i)=>v-mI[c][i]*mP[i])}),V={};for(let a=0;a<3;a++)for(let b=a;b<3;b++){const t=box(G[a].map((v,i)=>v*G[b][i]),w,h,r);V[''+a+b]=t.map((v,i)=>v-mI[a][i]*mI[b][i]+(a===b?4e-4:0))}
  const X=[0,1,2,3].map(()=>new Float32Array(n));for(let i=0;i<n;i++){const a=V['00'][i],b=V['01'][i],c=V['02'][i],e=V['11'][i],g=V['12'][i],q=V['22'][i],D=a*(e*q-g*g)-b*(b*q-g*c)+c*(b*g-e*c),x=cI[0][i],y=cI[1][i],z=cI[2][i];const p=((e*q-g*g)*x+(c*g-b*q)*y+(b*g-c*e)*z)/D,s=((c*g-b*q)*x+(a*q-c*c)*y+(b*c-a*g)*z)/D,t=((b*g-c*e)*x+(b*c-a*g)*y+(a*e-b*b)*z)/D;X[0][i]=p;X[1][i]=s;X[2][i]=t;X[3][i]=mP[i]-p*mI[0][i]-s*mI[1][i]-t*mI[2][i]}
  const Y=X.map(v=>box(v,w,h,1));
  // 관계가 뚜렷한 곳(물건과 배경 색이 다름)만 믿고, 아니면 부드러운 윤곽을 또렷하게 세워요
  const er=new Float32Array(n);for(let i=0;i<n;i++)er[i]=Math.abs(Y[0][i]*G[0][i]+Y[1][i]*G[1][i]+Y[2][i]*G[2][i]+Y[3][i]-A[i]);const E=box(er,w,h,2);
  const lo=new Float32Array(n),hi=new Float32Array(n);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let a=1,b=0;for(let v=Math.max(0,y-1);v<=Math.min(h-1,y+1);v++)for(let u=Math.max(0,x-1);u<=Math.min(w-1,x+1);u++){const t=A[v*w+u];if(t<a)a=t;if(t>b)b=t}lo[y*w+x]=a;hi[y*w+x]=b}
  const ss=A.map(a=>a>.96?1:0),kk=box(ss,w,h,3),C=G.map(g=>box(g.map((v,i)=>v*ss[i]),w,h,3));
  // 가는 가닥: 둘레의 물건 색과 배경 색 사이 어디쯤인지 큰 사진에서 바로 재요
  const R2=6,bs=A.map(a=>a<.03?1:0),bk=box(bs,w,h,R2),BC=G.map(g=>box(g.map((v,i)=>v*bs[i]),w,h,R2)),fs=A.map(a=>a>.9?1:0),fk=box(fs,w,h,R2),FC=G.map(g=>box(g.map((v,i)=>v*fs[i]),w,h,R2));
  const lo2=new Float32Array(n),hi2=new Float32Array(n);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let a=1,b=0;for(let v=Math.max(0,y-1);v<=Math.min(h-1,y+1);v++)for(let u=Math.max(0,x-1);u<=Math.min(w-1,x+1);u++){a=Math.min(a,lo[v*w+u]);b=Math.max(b,hi[v*w+u])}lo2[y*w+x]=a;hi2[y*w+x]=b}
  const RG=box(box(hi2.map((v,i)=>Math.max(0,Math.min(1,(v-lo2[i]-.3)/.3))),w,h,1).map(v=>Math.min(1,v*2.5)),w,h,1);
  const out=new Uint8ClampedArray(W*H*4),st=Math.max(1,Math.min(4,k));
  for(let y=0;y<H;y++){const fy=Math.max(0,Math.min(h-1,(y+.5)*h/H-.5)),y0=fy|0,y1=Math.min(h-1,y0+1),b=fy-y0;for(let x=0;x<W;x++){const fx=Math.max(0,Math.min(w-1,(x+.5)*w/W-.5)),x0=fx|0,x1=Math.min(w-1,x0+1),a=fx-x0;const p=y0*w+x0,q=y0*w+x1,u=y1*w+x0,v=y1*w+x1,wa=(1-a)*(1-b),wb=a*(1-b),wc=(1-a)*b,wd=a*b;const L=m=>m[p]*wa+m[q]*wb+m[u]*wc+m[v]*wd;const j=(y*W+x)*4;const l=Math.min(lo[p],lo[q],lo[u],lo[v]),t=Math.max(hi[p],hi[q],hi[u],hi[v]);let al,R=full[j]/255,g=full[j+1]/255,B=full[j+2]/255;
   let pj=-1,pw=0;const rg=k>1.05?Math.min(1,L(RG)*1.6):0;if(rg>.01){const nb=L(bk),nf=L(fk);if(nb>.04&&nf>.04){const b0=L(BC[0])/nb,b1=L(BC[1])/nb,b2=L(BC[2])/nb,d0=L(FC[0])/nf-b0,d1=L(FC[1])/nf-b1,d2=L(FC[2])/nf-b2,dd=d0*d0+d1*d1+d2*d2;pw=rg*Math.max(0,Math.min(1,(Math.sqrt(dd)-.16)*8));pj=((R-b0)*d0+(g-b1)*d1+(B-b2)*d2)/(dd+1e-6);
     // 배경 색도 물건 색도 아닌 다른 색이면 이 방법을 믿지 않아요
     const e0=R-b0-pj*d0,e1=g-b1-pj*d1,e2=B-b2-pj*d2,z=Math.sqrt((e0*e0+e1*e1+e2*e2)/(dd+1e-6));pw*=Math.max(0,Math.min(1,1.5-z*3));pj=Math.max(0,Math.min(1,(pj-.14)/.7))}}
   if(t<=.004&&!pw)al=0;else if(l>=.996&&!pw)al=1;else{const bi=L(A);if(k<1.05)al=bi;else{const gd=Math.max(l,Math.min(t,L(Y[0])*R+L(Y[1])*g+L(Y[2])*B+L(Y[3])));const mid=(l+t)/2,sp=t-l>.7?Math.max(l,Math.min(t,(bi-mid)*st*.8+mid)):bi;const tr=Math.max(0,Math.min(1,1.4-L(E)*14));al=gd*tr+sp*(1-tr);if(t-l>.7&&k>1.5)al=Math.max(0,Math.min(1,(al-.5)*1.25+.5));if(pw)al=al*(1-pw)+pj*pw}
    if(al<.012)al=0;if(al>.988)al=1;if(al&&al<.97){const f=L(kk);if(f>.03){const z=(1-al);R=R*(1-z)+L(C[0])/f*z;g=g*(1-z)+L(C[1])/f*z;B=B*(1-z)+L(C[2])/f*z}}}
   let s=0;if(sh){s=(sh[p*4+3]*wa+sh[q*4+3]*wb+sh[u*4+3]*wc+sh[v*4+3]*wd)/255;s=so<=1?s*so:1-(1-s)*(1-s*(so-1));s*=1-al}const T=al+s;if(!T)continue;out[j]=(R*255*al+26*s)/T;out[j+1]=(g*255*al+22*s)/T;out[j+2]=(B*255*al+18*s)/T;out[j+3]=T*255}}
  return{out,w:W,h:H}}
 // 그림자만 따로: 물건을 뺀 바닥에서, 그림자가 없을 때 밝기보다 얼마나 어두운지 → 검정의 투명도
 shadow(shades=[]){if(!this.sb)this.sb=this.shade0();const{S:S0,sy,fw,base}=this.sb,{mw:w,mh:h,A}=this,n=w*h,S=S0.slice(),out=new Uint8ClampedArray(n*4);
  for(const e of shades){const z=this.prep(e),{W,H,id}=z,m=W*H;if(!z.soft){const r=Math.max(2,Math.round(e.r*w*.3));z.soft=box(box(Float32Array.from(z.M,v=>v>0?1:0),W,H,r),W,H,r)}if(z.lit===undefined){const v=[];for(let i=0;i<m;i+=3)if(z.soft[i]<.02&&A[id[i]]<.02&&fw[id[i]]>.03)v.push(sy[id[i]]/fw[id[i]]);v.sort((a,b)=>a-b);z.lit=v.length>30?Math.max(v[Math.floor(v.length*.8)],base*.85):base}
   for(let i=0;i<m;i++){const k=z.soft[i];if(!k)continue;const j=id[i];if(e.kind==='cut')S[j]*=1-Math.min(1,k*1.5);else{const v=fw[j]>.03?sy[j]/fw[j]:z.lit;const d=Math.min(.75,Math.max(0,1-v/z.lit-.03)*1.2);S[j]=S[j]*(1-k)+Math.max(S[j],d)*k*e.amt/100}}}
  for(let i=0;i<n;i++){out[i*4]=26;out[i*4+1]=22;out[i*4+2]=18;out[i*4+3]=Math.min(1,S[i])*255}return{out,w,h}}
 shade0(){const{mw:w,mh:h,md:d,A}=this,n=w*h;let x0=w,x1=0,y0=h,y1=0;for(let i=0;i<n;i++)if(A[i]>.5){const x=i%w,y=(i/w)|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}const ow=x1-x0,oh=y1-y0;if(oh<10)return{S:new Float32Array(n),sy:new Float32Array(n),fw:new Float32Array(n),base:1};
  const Y=new Float32Array(n);for(let i=0;i<n;i++)Y[i]=(.3*d[i*4]+.59*d[i*4+1]+.11*d[i*4+2])/255;const free=A.map(a=>a<.02?1:0);
  // 물건이 있던 자리를 비우고 결을 뭉갠 밝기 (돌 · 천의 얼룩이 그림자로 남지 않게)
  const rs=Math.max(2,Math.round(w/130));const fw=soft(free,w,h,rs),sy=soft(Y.map((v,i)=>v*free[i]),w,h,rs);const top=y1-oh*.22;
  const fl=[];for(let y=Math.max(0,Math.round(top));y<h;y+=3)for(let x=0;x<w;x+=3){const i=y*w+x;if(free[i])fl.push(Y[i])}fl.sort((a,b)=>a-b);const base=fl[Math.floor(fl.length*.7)]||1;
  const nr=soft(A,w,h,Math.max(4,Math.round(Math.max(ow,oh)*.055)));let S=new Float32Array(n);for(let i=0;i<n;i++){const y=(i/w)|0;if(y<top)continue;const v=fw[i]>.03?sy[i]/fw[i]:base;const e=Math.max(0,1-v/base-.1);S[i]=Math.min(.7,e*1.25)*Math.min(1,nr[i]*4)*Math.min(1,(y-top)/(oh*.14))}
  S=soft(S,w,h,Math.max(1,Math.round(w/260)));let mx=0;for(let i=0;i<n;i++)if(S[i]>mx)mx=S[i];
  // 물건에 닿지 않은 얼룩은 버려요
  const on=Uint8Array.from(S,(v,i)=>v>.05||A[i]>.5?1:0),p=parts(on,w,h,1),keep=new Set();for(let i=0;i<n;i++)if(A[i]>.5)keep.add(p.id[i]);for(let i=0;i<n;i++){let v=S[i];if(!on[i])v=0;else if(!keep.has(p.id[i]))v=0;else v=Math.min(v,Math.max(0,(v-.05)*1.4));S[i]=v}
  return{S,sy,fw,base}}
}

/** 저장해 둔 모양(물건 · 그림자의 진하기)으로 사진을 다시 그려요. full: RGBA(W×H) */
export function paintCut(full,W,H,m,so){const n=m.w*m.h,mid=m.w===W&&m.h===H?full:resize(full,W,H,4,m.w,m.h);const me=Object.create(Cut.prototype);me.mw=m.w;me.mh=m.h;me.A=Float32Array.from(m.A,v=>v/255);me.G=[0,1,2].map(c=>{const a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=mid[i*4+c]/255;return a});
 me.shadow=()=>{const out=new Uint8ClampedArray(n*4);for(let i=0;i<n;i++)out[i*4+3]=m.S[i];return{out,w:m.w,h:m.h}};return me.render(full,W,H,[],so).out}
