/* eslint-disable @typescript-eslint/no-unused-expressions, @typescript-eslint/no-unused-vars -- ported drawing code, kept as in the prototype */
/* Story intro engine, ported from story-intro.html.
   Drawing code is unchanged; only DOM lookups, asset paths, fonts and
   start/stop (so React can mount and unmount it) were adapted. */
import {CHAPTERS,END,NIGHT0,NIGHT1,SHOPS,FAITH,PENNANTS,PHOTOS,PAL,REG,EDITIONS,CREST_SRC} from './config';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), lerp=(a,b,t)=>a+(b-a)*t;
function mulberry(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const hash=n=>{n=Math.sin(n*127.1+311.7)*43758.5453;return n-Math.floor(n);};
function hex2rgb(h){h=h.replace('#','');const n=parseInt(h,16);return[n>>16&255,n>>8&255,n&255];}
const rgb2hex=([r,g,b])=>'#'+[r,g,b].map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('');
const mix=(a,b,t)=>{const A=hex2rgb(a),B=hex2rgb(b);return rgb2hex(A.map((v,i)=>lerp(v,B[i],t)));};
function tile(n,fn){const c=document.createElement('canvas');c.width=c.height=n;fn(c.getContext('2d'),n);return c;}
function noiseField(n,seed,cell){const r=mulberry(seed),gw=Math.ceil(n/cell),grid=[];for(let i=0;i<gw*gw;i++)grid.push(r());const at=(x,y)=>grid[((y%gw+gw)%gw)*gw+((x%gw+gw)%gw)];const out=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const fx=x/cell,fy=y/cell,ix=Math.floor(fx),iy=Math.floor(fy),ux=fx-ix,uy=fy-iy,sx=ux*ux*(3-2*ux),sy=uy*uy*(3-2*uy);out[y*n+x]=lerp(lerp(at(ix,iy),at(ix+1,iy),sx),lerp(at(ix,iy+1),at(ix+1,iy+1),sx),sy);}return out;}
function makeTextures(paperHex,seed=7){const N=256,P=hex2rgb(paperHex);const n1=noiseField(N,seed,64),n2=noiseField(N,seed+1,16),n3=noiseField(N,seed+2,4);
 const paper=tile(N,g=>{const im=g.createImageData(N,N);for(let i=0;i<N*N;i++){const v=(n1[i]-.5)*10+(n2[i]-.5)*6+(n3[i]-.5)*7;im.data[i*4]=P[0]+v;im.data[i*4+1]=P[1]+v;im.data[i*4+2]=P[2]+v*1.1;im.data[i*4+3]=255;}g.putImageData(im,0,0);const r=mulberry(seed+9);for(let k=0;k<300;k++){const x=r()*N,y=r()*N,a=r()*Math.PI,l=3+r()*9;g.strokeStyle=r()<.5?'rgba(255,255,250,.28)':'rgba(120,100,70,.10)';g.lineWidth=.6+r()*.5;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();}});
 const ns=noiseField(N,seed+5,32);
 const mottle=tile(N,g=>{const im=g.createImageData(N,N);const col=new Float32Array(N);const r=mulberry(seed+11);for(let x=0;x<N;x++)col[x]=r()<.06?r():0;for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x;const v=255-(n1[i]*10+ns[i]*8+n3[i]*6)-col[x]*10*(.5+.5*n2[(y*3%N)*N+x]);im.data[i*4]=v;im.data[i*4+1]=v;im.data[i*4+2]=v;im.data[i*4+3]=255;}g.putImageData(im,0,0);});
 const speck=tile(N,g=>{const r=mulberry(seed+21);g.fillStyle=paperHex;for(let k=0;k<160;k++){const x=r()*N,y=r()*N,s=r()<.9?.5+r()*.9:1.4+r()*1.6;g.globalAlpha=.35+r()*.5;g.beginPath();g.ellipse(x,y,s,s*(.6+r()*.5),r()*3,0,7);g.fill();}g.globalAlpha=1;});
 return{paper,mottle,speck};}
function texFill(ctx,tex,x,y,w,h,unit=.6,op='source-over',alpha=1,off=[0,0]){const p=ctx.createPattern(tex,'repeat');p.setTransform(new DOMMatrix([unit,0,0,unit,off[0],off[1]]));ctx.save();ctx.globalCompositeOperation=op;ctx.globalAlpha=alpha;ctx.fillStyle=p;ctx.fillRect(x,y,w,h);ctx.restore();}
function wipeRegion(box,dir,p,seed=1,tail=26,step=5){const[x,y,w,h]=box,path=new Path2D();if(p>=1){path.rect(x-4000,y-4000,w+8000,h+8000);return path;}if(p<=0)return path;const along=dir==='down'||dir==='up'?h:w,across=dir==='down'||dir==='up'?w:h;const front=-tail+p*(along+tail*2);const pts=[];for(let s=-8;s<=across+8;s+=step){const n=hash(Math.floor(s/step)*7.13+seed*31.7),n2=hash(Math.floor(s/step/3)*3.7+seed);pts.push([s,front-tail*(n*.65+n2*.35)]);}const P=(a,b)=>dir==='down'?[x+a,y+b]:dir==='up'?[x+a,y+h-b]:dir==='right'?[x+b,y+a]:[x+w-b,y+a];let q=P(-8,-4000);path.moveTo(q[0],q[1]);for(const[a,b]of pts){q=P(a,b);path.lineTo(q[0],q[1]);}q=P(across+8,-4000);path.lineTo(q[0],q[1]);path.closePath();return path;}
function wipeFront(box,dir,p,tail=26){const[x,y,w,h]=box,along=dir==='down'||dir==='up'?h:w;const f=-tail+p*(along+tail*2);return dir==='down'?y+f:dir==='up'?y+h-f:dir==='right'?x+f:x+w-f;}
function ink(ctx,part,o){ctx.save();if(o.clip)ctx.clip(o.clip);const[dx,dy]=o.reg||[0,0];ctx.translate(dx,dy);ctx.fillStyle=o.color;if(part.paint){part.paint(ctx,o.color);ctx.restore();return;}let p=part.path;if(part.knock){p=new Path2D();p.addPath(part.path);p.addPath(part.knock);}const rule=part.knock?'evenodd':'nonzero';
 if(o.trap){ctx.save();ctx.translate(2.2,-1.6);ctx.globalCompositeOperation='multiply';ctx.globalAlpha=.45*o.trap;ctx.fill(p,rule);ctx.restore();}
 ctx.fill(p,rule);
 if(o.sheen){const lw=1.6;ctx.save();ctx.clip(p,rule);ctx.globalAlpha=.22*o.sheen;ctx.fillStyle='#fff';ctx.fill(p,rule);ctx.globalAlpha=1;ctx.fillStyle=o.color;ctx.translate(lw,lw);ctx.fill(p,rule);ctx.restore();}
 ctx.restore();}
function squeegee(ctx,a,b,lead,o={}){const beads=o.beads||[{t0:0,t1:1,color:o.color||'#333'}];const ux=b[0]-a[0],uy=b[1]-a[1],L=Math.hypot(ux,uy),tx=ux/L,ty=uy/L,nx=lead[0],ny=lead[1],s=o.scale||1,roll=o.roll||0;const pt=(t,d)=>[a[0]+tx*L*t+nx*d*s,a[1]+ty*L*t+ny*d*s];const poly=(l,f)=>{ctx.beginPath();l.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=f;ctx.fill();};const ext=10/L,back=-22*(o.handle??1);
 ctx.save();ctx.globalAlpha=.2;ctx.translate(6*s,8*s);poly([pt(-ext,back-4),pt(1+ext,back-4),pt(1+ext,6),pt(-ext,6)],'#000');ctx.restore();
 const W0=(o.bead||16);const wAt=t=>W0*(.82+.18*Math.sin(t*9)+.08*Math.sin(t*31));
 for(const bd of beads){const n=Math.max(12,Math.ceil((bd.t1-bd.t0)*L/8));ctx.beginPath();for(let i=0;i<=n;i++){const p=pt(lerp(bd.t0,bd.t1,i/n),3);i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);}for(let i=n;i>=0;i--){const t=lerp(bd.t0,bd.t1,i/n),p=pt(t,3+wAt(t));ctx.lineTo(p[0],p[1]);}ctx.closePath();ctx.fillStyle=bd.color;ctx.fill();
  ctx.fillStyle=mix(bd.color,'#ffffff',.25);ctx.beginPath();for(let i=0;i<=n;i++){const t=lerp(bd.t0,bd.t1,i/n),p=pt(t,3+wAt(t)*.15);i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]);}for(let i=n;i>=0;i--){const t=lerp(bd.t0,bd.t1,i/n),p=pt(t,3+wAt(t)*.45);ctx.lineTo(p[0],p[1]);}ctx.closePath();ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.7)';const span=(bd.t1-bd.t0)*L,gap=46;for(let q=((roll*60)%gap+gap)%gap;q<span;q+=gap){const t=bd.t0+q/L,p=pt(t,3+wAt(t)*.3);ctx.beginPath();ctx.ellipse(p[0],p[1],3.6*s,2*s,Math.atan2(ty,tx),0,7);ctx.fill();}}
 poly([pt(-ext*.6,-2),pt(1+ext*.6,-2),pt(1+ext*.6,4),pt(-ext*.6,4)],'#23201E');
 if((o.handle??1)>0){poly([pt(-ext,back),pt(1+ext,back),pt(1+ext,-2),pt(-ext,-2)],'#C48A52');poly([pt(-ext,back),pt(1+ext,back),pt(1+ext,back+4),pt(-ext,back+4)],'#D9A56C');}}
function poly(pts){const p=new Path2D();pts.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]));p.closePath();return p;}
function circ(x,y,r){const p=new Path2D();p.arc(x,y,r,0,Math.PI*2);return p;}
function ring(x,y,r0,r1){const p=new Path2D();p.arc(x,y,r1,0,Math.PI*2);p.moveTo(x+r0,y);p.arc(x,y,r0,0,Math.PI*2,true);return p;}
function unionP(l){const p=new Path2D();for(const q of l)p.addPath(q);return p;}
function rect(x,y,w,h){const p=new Path2D();p.rect(x,y,w,h);return p;}
function bandSteps(x,w,y0,y1,n=5){const p=new Path2D(),H=y1-y0;for(let i=0;i<n;i++){const cell=H/n,th=cell*(1-(i+.5)/n)*.95+1.2,top=y0+cell*i;p.rect(x,top,w,th);}return p;}
/* a sagging wire as a thin filled band (fills only, no strokes) */
function wire(x0,y0,x1,y1,sag,th=2.2){const n=16,up=[],dn=[];for(let i=0;i<=n;i++){const t=i/n,x=lerp(x0,x1,t),y=lerp(y0,y1,t)+sag*4*t*(1-t);up.push([x,y-th/2]);dn.push([x,y+th/2]);}return poly(up.concat(dn.reverse()));}


/** Mount the story on the given elements. Returns a stop() function. */
export function mountStory(els,onSkip){
const cs=getComputedStyle(document.documentElement);
const FD=(cs.getPropertyValue('--font-display').trim()||"'Big Shoulders Display'")+',sans-serif';
const FB=(cs.getPropertyValue('--font-body').trim()||'Outfit')+',sans-serif';
let dead=false,raf=0;const offs=[];const on=(t,e,f,o)=>{t.addEventListener(e,f,o);offs.push(()=>t.removeEventListener(e,f,o));};
/* ================= setup ================= */
const PH=PHOTOS.map(src=>{const im=new Image();im.src=src;return im;});const CREST=new Image();CREST.src=CREST_SRC;const crestOK=()=>CREST.complete&&CREST.naturalWidth>0;
const{skip:skipB,canvas:cv,story,hint,play:playB,dots:dotsEl}=els;const ctx=cv.getContext('2d');
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
let T=null,W=0,H=0,dpr=1,k=1,ty=0,Vw=1000,KX=.3;
let playing=!RM,ended=false,SPEED=190,cam=0,camT=0,vel=0,idle=0,phase=0,last=performance.now(),now=0,popT=-9,cheerT=-9,goalT=-1,ptr=null;
let chap=0,chapT=0,prevChap=0;
const printed=new Map(); // pull start times for world signs
let world=null;

function build(){ // all world props, regenerated on resize (depends on Vw)
 const r=mulberry(42),R=(a,b)=>a+r()*(b-a),pick=a=>a[Math.floor(r()*a.length)];
 const w={far:[],stalls:[],mid:[],near:[],fg:[],wires:[]};
 // far buildings (parallax .35)
 let x=-200,si=0;const farEnd=END*.35+Vw+400;
 while(x<farEnd){const bw=R(150,260),cityEdge=(x-Vw*.2)/.35>5500;const bh=cityEdge?R(120,220):R(300,540);
  const b={x,w:bw,h:bh,tank:r()<.6,bal:Math.floor(R(1,4)),sign:null};
  if(!cityEdge&&r()<.75)b.sign={t:SHOPS[si++%SHOPS.length],c:pick(['red','gold','paper','mid']),y:R(.35,.62)};
  w.far.push(b);x+=bw+R(4,18);}
 for(let i=0;i<w.far.length-1;i++){const a=w.far[i],b=w.far[i+1];if(r()<.7)w.wires.push([a.x+a.w*.8,880-a.h*R(.5,.8),b.x+b.w*.2,880-b.h*R(.5,.8),R(18,46)]);}
 // mid layer (parallax .7): stalls with gaps for features
 const M=c=>c*.7+Vw*.5; // mid x where an item is centred on screen when cam=c
 const feats=[{c:2750,w:760,k:'church'},{c:3800,w:1140,k:'line'},{c:5080,w:640,k:'mural'},{c:6200,w:3000,k:'ground'}];
 x=-100;
 while(x<END*.7+Vw){const f=feats.find(f=>Math.abs(x-M(f.c))<f.w/2+120);if(f){x=M(f.c)+f.w/2+130;continue;}
  w.stalls.push({x,w:R(170,240),aw:pick(['red','gold','mid']),hang:Math.floor(R(2,5)),pole:r()<.5});x+=R(220,320);}
 w.banners=[];{let bi=0;for(let c=650;c<5400;c+=R(780,1100)){const bx=M(c)+R(-80,80),txt=FAITH[bi%FAITH.length],bw=txt.length*14+90;if(feats.some(f=>Math.abs(bx+bw/2-M(f.c))<f.w/2+bw/2+40))continue;w.banners.push({x:bx,w:bw,t:txt,c:['red','gold','paper','mid'][bi%4]});bi++;}}
 w.church=M(2750);w.line=M(3800);w.mural=M(5080);w.pitch=M(5900);w.roadSign=M(380)-Vw*.18;
 // mid crowd
 for(let c=-200;c<END;c+=R(40,90)){const mx=c*.7+R(0,Vw);if(Math.abs(mx-w.church)<300)continue;if(mx>w.pitch-200&&mx<w.pitch+1900)continue;
  w.mid.push(person(r,mx,R(872,890),.62));}
 // spectators behind the pitch fence
 for(let i=0;i<34;i++)w.mid.push(Object.assign(person(r,w.pitch+120+i*R(40,52),884,.62),{fan:1}));
 // near crowd (parallax 1)
 for(let c=150;c<END-500;c+=R(38,78)){const nx=c+R(0,Vw*.9);if(nx>END+Vw*.1)continue;if(Math.abs(nx-(2750+Vw*.5))<120&&r()<.6)continue;
  const p=person(r,nx,r()<.55?R(896,932):R(990,1030),1);w.near.push(p);}
 // foreground lamp posts / big passers (parallax 1.3)
 for(let c=300;c<END*1.3+Vw;c+=R(520,900))w.fg.push({x:c,k:r()<.55?'lamp':'pass',p:person(r,c,1120,1.5)});
 w.pitchStart=NIGHT1+Vw*.5; w.near=w.near.filter(p=>p.x<w.pitchStart-60); w.goal=END+Vw*.8; w.kidStop=END-320+Vw*KX;
 return w;}
function person(r,x,y,s){const R=(a,b)=>a+r()*(b-a),pick=a=>a[Math.floor(r()*a.length)];
 const kind=pick(['kurta','kurta','saree','saree','shirt','kid','elder','basket']);
 return{x,y,s:s*(kind==='kid'?.7:R(.92,1.08)),kind,c1:pick(['paper','red','gold','mid','far','paper']),c2:pick(['red','gold','paper','mid']),seed:r()*100,react:0,cheer:0,look:0};}

function resize(){dpr=Math.min(window.devicePixelRatio||1,1.5);W=cv.clientWidth;H=cv.clientHeight;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
 const s=Math.min(H/1000,W/560);k=s*dpr;ty=cv.height-1000*k;Vw=W/s;KX=W<700?.26:.3;
 if(!T)T=makeTextures(PAL.day.paper);world=build();}

/* ================= drawing helpers ================= */
let pal=PAL.day;
const L=par=>ctx.setTransform(k,0,0,k,-cam*par*k,ty);
const S=()=>ctx.setTransform(k,0,0,k,0,ty);           // screen space in world units (y 0..1000 = bottom-anchored)
const fillI=(path,key,extra)=>{const[dx,dy]=REG[key]||[0,0];ctx.save();ctx.translate(dx,dy);ctx.fillStyle=pal[key]||key;ctx.fill(path,extra||'nonzero');ctx.restore();};
const vis=(x,w,par)=>x+w>cam*par-60&&x<cam*par+Vw+60;
function textPaint(t,x,y,size,font,align='center'){return c=>{c.font=`${font} ${size}px ${FD},${FB}`;c.textAlign=align;c.textBaseline='middle';c.fillText(t,x,y);};}
function pullFor(id,trigger){ // linear squeegee pull 0..1 after first trigger (pulls do not ease)
 if(trigger&&!printed.has(id))printed.set(id,now);const t0=printed.get(id);return t0==null?0:RM?1:clamp((now-t0)/520);}
function pullSqueegee(box,p,col){if(p<=0||p>=1)return;const x=wipeFront(box,'right',p);squeegee(ctx,[x+8,box[1]-12],[x+8,box[1]+box[3]+12],[1,0],{color:pal[col]||col,roll:x/30,scale:.7,handle:.6,bead:12});}

/* ---------- people ---------- */
function drawPerson(p,par,kx){const s=p.s,f=p.y,lean=p.react*.18*(p.y>955?-1:1)+p.look*.06;
 const bob=RM?0:Math.sin(now/500+p.seed)*1.2-p.cheer*Math.abs(Math.sin(now/120+p.seed))*10*s;
 const X=p.x,Y=f+bob+p.react*(p.y>955?22:-34)*(par===1?1:0);
 const h=p.kind==='kid'?120:170,sh=h*s;
 ctx.save();ctx.translate(X,Y);ctx.rotate(lean);ctx.scale(s,s);
 const top=-h, arm=p.cheer>.1?p.cheer:0;
 // legs / skirt
 if(p.kind==='saree'){fillI(poly([[-16,-80],[16,-80],[22,0],[-22,0]]),p.c1);fillI(poly([[-14,-118],[18,-80],[22,-6],[10,-6],[4,-74],[-14,-104]]),p.c2);}
 else{fillI(rect(-12,-62,10,62),'near');fillI(rect(3,-62,10,62),'near');}
 // torso
 const tc=p.kind==='saree'?p.c2:p.c1;
 fillI(poly([[-17,top+42],[17,top+42],[p.kind==='kurta'||p.kind==='elder'?21:18,p.kind==='kurta'||p.kind==='elder'?-46:-62],[p.kind==='kurta'||p.kind==='elder'?-21:-18,p.kind==='kurta'||p.kind==='elder'?-46:-62]]),tc==='paper'&&par<1?'paper':tc);
 // arms (raise when cheering)
 for(const sd of[-1,1]){const a=arm?(-2.4+Math.sin(now/140+p.seed+sd)*.25)*sd:sd*.12;ctx.save();ctx.translate(sd*16,top+46);ctx.rotate(a);fillI(poly([[-5,0],[5,0],[4,52],[-4,52]]),'near');ctx.restore();}
 // head
 fillI(circ(0+p.look*4,top+28,15),'near');
 if(p.kind==='saree')fillI(poly([[-15,top+22],[16,top+16],[18,top+40],[-14,top+44]]),p.c2);
 if(p.kind==='elder'){fillI(rect(-15,top+8,30,8),'paper');fillI(rect(22,-90,4,90),'near');}
 if(p.kind==='basket')fillI(poly([[-24,top+8],[24,top+8],[18,top-8],[-18,top-8]]),'gold');
 ctx.restore();}

/* ---------- kid + ball ---------- */
function kidAndBall(){const kx=cam+Vw*KX;const shoot=clamp((cam-(END-280))/250);
 const scored=shoot>=1;if(scored&&goalT<0){goalT=now;cheerT=now;}if(!scored)goalT=-1;
 const gy=932,celebrate=goalT>0?clamp((now-goalT)/400):0;
 const pop=RM?0:clamp((now-popT)/900),popH=pop>0&&pop<1?260*4*pop*(1-pop):0;
 const juggling=!RM&&idle>.7&&shoot===0;
 let bx,by,rot;
 if(shoot>0&&shoot<1){const gx=world.goal+30,gyy=gy-60;bx=lerp(kx+40,gx,shoot);by=lerp(gy-12,gyy,shoot)-210*4*shoot*(1-shoot);rot=shoot*14;}
 else if(scored){bx=world.goal+34;by=gy-60+Math.sin((now-goalT)/90)*Math.exp(-(now-goalT)/500)*8;rot=0;}
 else if(juggling){const u=Math.abs(Math.sin(now/260));bx=kx+22;by=gy-14-u*95;rot=now/200;}
 else{const touch=Math.sin(phase*.5);bx=kx+40+touch*14;by=gy-12-Math.max(0,Math.sin(phase))*3-popH;rot=bx/12;}
 // kid
 const run=juggling||scored?0:Math.min(1,Math.abs(vel)/6),sw=Math.sin(phase)*.75*run;
 const jump=scored?Math.abs(Math.sin((now-goalT)/180))*26*celebrate:0;
 ctx.save();ctx.translate(kx,gy-jump);ctx.scale(1.15,1.15);
 const kick=juggling?Math.max(0,Math.sin(now/260*2))*.8:shoot>0&&shoot<.25?1.1:0;
 // legs with socks (gold) and boots
 for(const[sd,a]of[[-1,-sw],[1,sw-kick]]){ctx.save();ctx.translate(sd*5,-62);ctx.rotate(a);fillI(rect(-5,0,10,40),'near');fillI(rect(-5,34,10,20),'gold');fillI(poly([[-6,52],[12,52],[12,62],[-6,62]]),'near');ctx.restore();}
 fillI(poly([[-15,-70],[15,-70],[17,-50],[-17,-50]]),'near');                              // shorts
 fillI(poly([[-16,-122],[16,-122],[19,-66],[-19,-66]]),'red');                             // jersey
 ink(ctx,{paint:textPaint('33',0,-95,25,'900')},{color:pal.paper,reg:REG.paper});
 const armsUp=scored?celebrate:0;
 for(const sd of[-1,1]){ctx.save();ctx.translate(sd*15,-118);ctx.rotate(armsUp?-2.5*sd:-sw*sd*.9+sd*.15);fillI(poly([[-4,0],[4,0],[3,42],[-3,42]]),'near');ctx.restore();}
 fillI(circ(2,-140,15),'near');fillI(poly([[-14,-148],[16,-152],[14,-142],[-15,-140]]),'near');
 ctx.restore();
 // ball: paper is the brightest colour on the sheet
 ctx.save();ctx.translate(bx,by);ctx.rotate(rot);
 fillI(circ(0,0,13),'paper');fillI(poly([[0,-5],[5,-1.5],[3,4.5],[-3,4.5],[-5,-1.5]]),'near');
 for(let i=0;i<5;i++){const a=i*1.2566-1.57;fillI(circ(Math.cos(a)*11,Math.sin(a)*11,3),'near');}
 ctx.restore();
 return{kx,bx,by,scored};}

/* ================= the print ================= */
function drawScene(P){pal=P;const night=P===PAL.night;
 // sky (screen space): flat ink + stepped bands, sun rings
 S();fillI(rect(-50,-2000,Vw+100,3100),'sky1');fillI(bandSteps(-50,Vw+100,330,760,6),'sky2');
 ctx.setTransform(k,0,0,k,-cam*.04*k,ty);
 const sx=Vw*.72+120,sy=300;
 if(night){for(let i=0;i<3;i++)fillI(ring(sx,sy,48+i*26,58+i*26),'far');fillI(circ(sx,sy,40),'paper');}
 else{for(let i=3;i>=0;i--)fillI(circ(sx,sy,70+i*34),i%2?'sky1':'gold');fillI(circ(sx,sy,62),'paper');}
 // far: Karol Bagh facades, rooftop water tanks, balconies, signboards
 L(.35);
 for(const b of world.far){if(!vis(b.x,b.w,.35))continue;const top=880-b.h;
  fillI(rect(b.x,top,b.w,b.h+40),'far');
  if(b.tank){fillI(rect(b.x+b.w*.65,top-34,30,34),'near');fillI(rect(b.x+b.w*.65-3,top-38,36,6),'near');}
  for(let i=0;i<b.bal;i++){const yy=top+40+i*((b.h-120)/Math.max(1,b.bal));
   fillI(rect(b.x+14,yy,b.w-28,46),'mid');fillI(rect(b.x+10,yy+40,b.w-20,8),'near');
   for(let wx=b.x+24;wx<b.x+b.w-30;wx+=34)fillI(rect(wx,yy+8,16,24),night&&hash(wx+yy)>.5?'gold':'sky1');}
  if(b.sign){const sw=Math.min(b.w-16,b.sign.t.length*15+34),sy2=top+b.h*b.sign.y,box=[b.x+(b.w-sw)/2,sy2,sw,44];
   const sc=(b.x-cam*.35)/Vw,pp=pullFor('f'+b.x,sc<.92);const clip=wipeRegion(box,'right',pp,b.x|0);
   ink(ctx,{path:rect(...box)},{color:pal[b.sign.c],reg:REG[b.sign.c],clip,sheen:1});
   ink(ctx,{paint:textPaint(b.sign.t,box[0]+sw/2,sy2+23,26,'800')},{color:b.sign.c==='paper'||b.sign.c==='gold'?pal.near:pal.paper,reg:[.8,.4],clip});
   pullSqueegee(box,pp,b.sign.c);}}
 for(const w of world.wires)fillI(wire(...w),'near');
 // mid: stalls with striped awnings and hanging clothes
 L(.7);
 fillI(rect(cam*.7-60,880,Vw+120,200),'mid');
 if(vis(world.roadSign-10,260,.7)){const x=world.roadSign;fillI(rect(x+120,640,8,240),'near');ink(ctx,{path:rect(x,600,250,64)},{color:'#1E6B4E',sheen:1});fillI(rect(x+6,606,238,52),'paper');fillI(rect(x+10,610,230,44),'#1E6B4E');ink(ctx,{paint:textPaint('AJMAL KHAN ROAD',x+125,632,26,'800')},{color:pal.paper,reg:[.6,.4]});}
 for(const st of world.stalls){if(!vis(st.x,st.w,.7))continue;
  fillI(rect(st.x+8,742,6,140),'near');fillI(rect(st.x+st.w-14,742,6,140),'near');
  const aw=poly([[st.x-10,722],[st.x+st.w+10,722],[st.x+st.w+24,770],[st.x-24,770]]);fillI(aw,st.aw);
  const stripes=new Path2D();for(let i=0;i<8;i+=2){const a=st.x-10+(st.w+20)*i/8,b=st.x-10+(st.w+20)*(i+1)/8;stripes.addPath(poly([[a,722],[b,722],[b+(i+1)*3-12,770],[a+i*3-12,770]]));}fillI(stripes,'paper');
  fillI(rect(st.x+10,820,st.w-20,62),'near');
  for(let i=0;i<st.hang;i++){const hx=st.x+28+i*(st.w-56)/Math.max(1,st.hang-1),c=['red','gold','paper','far'][i%4];fillI(poly([[hx-14,772],[hx+14,772],[hx+18,812],[hx-18,812]]),c);}}
 // faith banners strung across the street
 for(const b of world.banners){if(!vis(b.x-20,b.w+40,.7))continue;const x=b.x,y=612,w=b.w,h=58;
  fillI(rect(x-8,592,8,290),'near');fillI(rect(x+w,592,8,290),'near');
  const box=[x,y,w,h],pp=pullFor('b'+(x|0),(x-cam*.7)/Vw<.9),clip=wipeRegion(box,'right',pp,(x|0)%97);
  ink(ctx,{path:poly([[x,y],[x+w,y],[x+w-16,y+h/2],[x+w,y+h],[x,y+h],[x+16,y+h/2]])},{color:pal[b.c],reg:REG[b.c],clip,sheen:1});
  const tc=b.c==='paper'||b.c==='gold'?pal.near:pal.paper,cxx=x+38,cyy=y+h/2;
  ink(ctx,{path:unionP([rect(cxx-3,cyy-16,6,32),rect(cxx-11,cyy-8,22,6)])},{color:b.c==='red'?pal.gold:pal.red,clip,reg:[.8,-.6]});
  ink(ctx,{paint:textPaint(b.t,x+56+(w-70)/2,cyy+1,24,'900')},{color:tc,clip,reg:[.6,.4]});
  pullSqueegee(box,pp,b.c);}
 // church: St. Augustine's (a simple generic facade)
 const cx=world.church;if(vis(cx-380,760,.7)){
  fillI(poly([[cx-300,880],[cx-300,560],[cx-150,470],[cx-150,880]]),'paper');fillI(poly([[cx+150,880],[cx+150,470],[cx+300,560],[cx+300,880]]),'paper');
  fillI(rect(cx-150,430,300,450),'paper');fillI(poly([[cx-150,430],[cx,330],[cx+150,430]]),'paper');
  fillI(rect(cx-60,230,120,200),'paper');fillI(poly([[cx-70,236],[cx,150],[cx+70,236]]),'far');
  fillI(rect(cx-5,90,10,70),'gold');fillI(rect(cx-22,108,44,10),'gold');
  fillI(ring(cx,530,40,58),'red');fillI(circ(cx,530,40),'gold');
  for(const sd of[-1,1])fillI(rect(cx+sd*225-18,620,36,70),'mid'),fillI(poly([[cx+sd*225-18,620],[cx+sd*225,598],[cx+sd*225+18,620]]),'mid');
  fillI(poly([[cx-50,880],[cx-50,735],[cx,692],[cx+50,735],[cx+50,880]]),'near');
  { // name board over the door, printed when it comes into view
   const box=[cx-205,592,410,86],pp=pullFor('churchboard',(cx-cam*.7)/Vw<.8),clip=wipeRegion(box,'right',pp,21);
   ink(ctx,{path:rect(...box)},{color:pal.near,clip,sheen:1});ink(ctx,{path:rect(cx-199,598,398,2)},{color:pal.gold,clip});ink(ctx,{path:rect(cx-199,670,398,2)},{color:pal.gold,clip});
   ink(ctx,{paint:textPaint("ST. AUGUSTINE’S FORANE",cx,619,27,'900')},{color:pal.paper,clip,reg:[.6,.4]});
   ink(ctx,{paint:textPaint('SYRO-MALABAR CHURCH',cx,644,23,'800')},{color:pal.gold,clip,reg:[.6,.4]});
   ink(ctx,{paint:c=>{c.font=`600 12px ${FB}`;c.textAlign='center';c.textBaseline='middle';c.fillText('Catholic parish · Karol Bagh',cx,662);}},{color:pal.paper,clip});
   pullSqueegee(box,pp,'gold');}
  fillI(rect(cx-150,860,300,22),'far');fillI(rect(cx-300,560,18,320),'far');fillI(rect(cx+282,560,18,320),'far');}
 // the edition line: five prints pegged across the street, each a new palette
 const lx=world.line;if(vis(lx-480,960,.7)){
  fillI(rect(lx-560,470,10,410),'near');fillI(rect(lx+550,470,10,410),'near');fillI(wire(lx-555,480,lx+555,480,40,3),'near');
  for(let i=0;i<5;i++){const t=(i+.5)/5,px=lerp(lx-520,lx+520,t)-75,py=480+40*4*t*(1-t)+8,sway=RM?0:Math.sin(now/700+i)*.03;
   const E=EDITIONS[i],box=[0,0,150,214];ctx.save();ctx.translate(px+75,py);ctx.rotate(sway);ctx.translate(-75,0);
   const scx=(px-cam*.7)/Vw,pp=pullFor('e'+i,scx<.85-i*.02);const clip=wipeRegion(box,'down',pp,i+3,12,4);
   fillI(rect(0,0,150,214),'paper');
   const ph=PH[i];
   if(ph&&ph.complete&&ph.naturalWidth){ctx.save();ctx.clip(clip);ctx.drawImage(ph,8,8,134,160);ctx.restore();}
   else{ink(ctx,{path:rect(8,8,134,160)},{color:E[0],clip});ink(ctx,{path:bandSteps(8,134,50,130,4)},{color:E[1],clip,reg:[1,-1]});ink(ctx,{path:poly([[8,168],[8,124],[50,104],[90,118],[142,96],[142,168]])},{color:E[2],clip,reg:[-1,1]});}
   ink(ctx,{path:rect(8,168,134,38)},{color:E[3],clip,sheen:1});
   ink(ctx,{paint:textPaint((i+1)+'.0',75,188,28,'900')},{color:E[4],clip,reg:[1,.6]});
   fillI(rect(67,-10,16,16),'near');ctx.restore();}}
 // charity mural: a heart inside sun rings on a wall
 const mx=world.mural;if(vis(mx-320,640,.7)){
  fillI(rect(mx-300,520,600,362),'far');fillI(rect(mx-300,510,600,14),'near');
  const pp=pullFor('mural',(mx-cam*.7)/Vw<.85),box=[mx-280,530,560,300],clip=wipeRegion(box,'down',pp,9);
  for(let i=3;i>=0;i--)ink(ctx,{path:circ(mx,720,50+i*24)},{color:i%2?pal.far:pal.gold,clip,reg:[0,0]});
  const hp=new Path2D();hp.moveTo(mx,778);hp.bezierCurveTo(mx-100,712,mx-76,636,mx,678);hp.bezierCurveTo(mx+76,636,mx+100,712,mx,778);hp.closePath();
  ink(ctx,{path:hp},{color:pal.red,clip,reg:REG.red,sheen:1,trap:1});
  ink(ctx,{paint:textPaint('GIVE WITH PURPOSE',mx,558,36,'900')},{color:pal.paper,clip,reg:[1,.5]});
  ink(ctx,{paint:textPaint('16 TEAMS · PROCEEDS TO CHARITY',mx,594,18,'800')},{color:pal.paper,clip,reg:[.5,.5]});
  if(pp<1){const y=wipeFront(box,'down',pp);squeegee(ctx,[box[0]-10,y+8],[box[0]+box[2]+10,y+8],[0,1],{color:pal.red,roll:y/30,scale:.8,beads:[{t0:0,t1:.5,color:pal.red},{t0:.5,t1:1,color:pal.gold}]});}}
 // ClayGrounds: fence, floodlights
 const px0=world.pitch;if(cam*.7+Vw>px0-200){
  for(let i=0;i<3;i++){const fx=px0+260+i*620;if(!vis(fx-40,80,.7))continue;fillI(rect(fx-6,650,12,230),'near');fillI(rect(fx-46,636,92,40),'near');
   for(let j=0;j<4;j++)fillI(circ(fx-33+j*22,656,8),night?'paper':'sky1');if(night)fillI(ring(fx,656,56,63),'gold');}
  const fence=new Path2D();for(let fx=px0;fx<px0+2400;fx+=60)fence.addPath(rect(fx,760,5,122));fence.addPath(rect(px0,758,2400,6));fillI(fence,'near');
  ink(ctx,{paint:textPaint('CLAYGROUNDS',px0+700,720,44,'900')},{color:night?pal.gold:pal.near,reg:[1,-.6]});}
 // mid crowd
 for(const p of world.mid)if(vis(p.x-30,60,.7))drawPerson(p,.7);
 // near ground: road, then pitch turf
 L(1);
 const pitchStart=world.pitchStart;
 fillI(rect(cam-60,915,Vw+120,400),'road');
 if(cam+Vw>pitchStart){fillI(rect(pitchStart,915,4000,400),night?'road':'mid');fillI(rect(pitchStart,915,4000,5),'paper');}
 // near crowd + kid, depth-sorted
 const items=[];
 for(const p of world.near)if(vis(p.x-40,80,1))items.push(p);
 items.sort((a,b)=>a.y-b.y);
 // goal (behind kid depth)
 const gx=world.goal;if(vis(gx-60,200,1)){const bulge=goalT>0?Math.exp(-(now-goalT)/600)*18:0;
  const net=new Path2D();for(let i=0;i<=6;i++)net.addPath(rect(gx+i*12+bulge*(i/6),770,2,160));for(let j=0;j<=8;j++)net.addPath(rect(gx,770+j*20,80+bulge,2));fillI(net,'paper');
  fillI(rect(gx-14,760,14,172),'paper');fillI(rect(gx-14,760,100,12),'paper');}
 for(const it of items)if(it.y<955)drawPerson(it,1);
 kidAndBall();
 for(const it of items)if(it.y>=955)drawPerson(it,1);
 // foreground (parallax 1.3): lamp posts with bulb strings, big passers cropped by the frame
 L(1.3);
 for(const f of world.fg){if(!vis(f.x-60,120,1.3))continue;
  if(f.k==='lamp'){fillI(rect(f.x,300,16,800),'near');fillI(rect(f.x-40,300,96,14),'near');fillI(wire(f.x+8,330,f.x+420,360,60,3),'near');for(let i=1;i<6;i++){const t=i/6;fillI(circ(f.x+8+412*t,330+30*t+60*4*t*(1-t)+10,7),i%2?'gold':'red');}
   const pt=PENNANTS[(f.x/97|0)%PENNANTS.length],pc=['red','paper','gold'][(f.x/131|0)%3],ph=Math.max(170,pt.length*20+40),pw=56,px=f.x-50;
   fillI(poly([[px,316],[px+pw,316],[px+pw,316+ph],[px+pw/2,316+ph-18],[px,316+ph]]),pc);
   ink(ctx,{paint:c=>{c.save();c.translate(px+pw/2,316+(ph-18)/2);c.rotate(-Math.PI/2);c.font=`900 28px ${FD},sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText(pt,0,1);c.restore();}},{color:pc==='red'?pal.paper:pal.near,reg:[.6,.4]});}
  else drawPerson(f.p,1.3);}
}

/* ---------- headers printed into the sky (screen space) ---------- */
function wrap(t,max,size,weight){ctx.font=`${weight} ${size}px ${FD},sans-serif`;const words=t.split(' '),lines=[];let l='';for(const w of words){const tt=l?l+' '+w:w;if(ctx.measureText(tt).width>max&&l){lines.push(l);l=w;}else l=tt;}lines.push(l);return lines;}
function drawHeader(c,clip,night){S();const m=Math.max(24,Vw*.05),max=Math.min(Vw-m*2,760);let size=Math.min(78,Vw/9),lines;
 for(;size>30;size-=2){lines=wrap(c.h.toUpperCase(),max,size,'900');if(lines.length<=3)break;}
 const col=night?pal.paper:pal.near,y0=1000-H*dpr/k+60+64*dpr/k;
 ctx.save();if(clip)ctx.clip(clip);
 lines.forEach((l,i)=>ink(ctx,{paint:c2=>{c2.font=`900 ${size}px ${FD},sans-serif`;c2.textAlign='left';c2.textBaseline='top';c2.fillText(l,m,y0+i*size*1.02);}},{color:col,reg:[1.2,-.6]}));
 ink(ctx,{paint:c2=>{c2.font=`600 ${Math.max(15,size*.3)}px ${FB}`;c2.textAlign='left';c2.textBaseline='top';c2.fillText(c.s,m+2,y0+lines.length*size*1.02+10);}},{color:night?pal.gold:pal.red,reg:[.5,.5]});
 ctx.restore();return[m-10,y0-12,max+20,lines.length*size*1.02+size*.5+30];}
function drawLockup(p){S();const m=Math.max(24,Vw*.05),y0=1000-H*dpr/k+60+64*dpr/k,wide=Vw>=900,cs=crestOK()?(wide?Math.min(300,Vw*.24):Math.min(230,Vw*.42)):0,max=Math.min(Vw-m*2-(wide&&cs?cs+40:0),900);
 let size=Math.min(110,Vw/6.5),lines;for(;size>34;size-=2){lines=wrap('AUGUSTINE CHAMPIONSHIP 5.0',max,size,'900');ctx.font=`900 ${size}px ${FD},sans-serif`;if(lines.every(l=>ctx.measureText(l).width<=max))break;}const box=[m-10,y0-10,max+20,lines.length*size+120];
 const clip=wipeRegion(box,'right',p,5);
 lines.forEach((l,i)=>ink(ctx,{paint:c=>{c.font=`900 ${size}px ${FD},sans-serif`;c.textAlign='left';c.textBaseline='top';c.fillText(l,m,y0+i*size*.98);}},{color:i===lines.length-1?pal.gold:pal.paper,reg:[1.4,-.8],clip}));
 ink(ctx,{paint:c=>{c.font=`600 ${Math.max(16,size*.22)}px ${FB}`;c.textAlign='left';c.textBaseline='top';c.fillText('Play with passion. Give with purpose.',m+2,y0+lines.length*size*.98+12);}},{color:pal.paper,clip});
 if(cs){const r=CREST.naturalHeight/CREST.naturalWidth,cw=cs,ch=cs*r,cx=wide?Vw-m-cw:(Vw-cw)/2,cy=wide?y0:y0+lines.length*size*.98+Math.max(16,size*.22)+34+58+28;
  const cc=wipeRegion([cx-10,cy-10,cw+20,ch+20],'down',clamp((p-.25)/.6),11);ctx.save();ctx.clip(cc);ctx.drawImage(CREST,cx,cy,cw,ch);ctx.restore();}
 // info band, printed last
 const by=y0+lines.length*size*.98+Math.max(16,size*.22)+34,bw=Math.min(max,900),q=clamp((p-.55)/.45),band=[m,by,bw,58],bclip=wipeRegion(band,'right',q,8);
 ink(ctx,{path:rect(...band)},{color:pal.near,clip:bclip,sheen:1});
 const items=bw<560?['24 JAN 2027','CLAYGROUNDS','16 TEAMS']:['24 JAN 2027','CLAYGROUNDS BY PLAZA','16 TEAMS'];
 let fs=26;const colW=bw/items.length-14;for(;fs>11;fs--){ctx.font=`800 ${fs}px ${FD},${FB}`;if(items.every(t=>ctx.measureText(t).width<=colW))break;}
 items.forEach((t,i)=>ink(ctx,{paint:textPaint(t,m+bw*(i+.5)/items.length,by+30,fs,'800')},{color:i===0?pal.gold:pal.paper,clip:bclip,reg:[.6,.4]}));
 pullSqueegee(box,p,'gold');}

/* ================= loop ================= */
function frame(t){if(dead)return;const dt=Math.min(.05,(t-last)/1000);last=t;now=t;
 const rect=story.getBoundingClientRect(),onScreen=rect.bottom>0&&rect.top<window.innerHeight;
 if(playing&&onScreen&&document.visibilityState==='visible'){camT=Math.min(END,camT+SPEED*dt);if(camT>=END){playing=false;ended=true;syncUI();}}
 const prev=cam;cam=RM?camT:lerp(cam,camT,1-Math.pow(.0015,dt));if(Math.abs(cam-camT)<.05)cam=camT;vel=(cam-prev)/Math.max(dt,.001)/60;
 phase+=Math.abs(cam-prev)*.06;idle=Math.abs(vel)<.15?idle+dt:0;
 if(rect.bottom<0||rect.top>window.innerHeight){(raf=requestAnimationFrame(frame));return;}
 if(chap!==uiChap)syncUI();
 // chapters
 let ci=0;CHAPTERS.forEach((c,i)=>{if(cam>=c.at)ci=i;});if(ci!==chap){prevChap=chap;chap=ci;chapT=now;}
 // crowd reactions
 const kx=cam+Vw*KX,pw=ptr?{x:cam+ptr.x,y:ptr.y}:null,cheer=clamp(1-(now-cheerT)/1600);
 for(const p of world.near){if(!vis(p.x-40,80,1))continue;const d=p.x-kx;
  const tr=d>-50&&d<230?1-Math.abs(d-60)/200:0;p.react=lerp(p.react,clamp(tr),.12);
  const passed=d<-20&&d>-260?1:0;p.cheer=lerp(p.cheer,Math.max(passed*.8,cheer*(Math.abs(d)<500?1:0),pw&&Math.hypot(pw.x-p.x,pw.y-(p.y-80))<140?1:0),.1);
  p.look=lerp(p.look,pw?clamp((pw.x-p.x)/200,-1,1):-Math.sign(d)*.6,.08);}
 for(const p of world.mid){const d=p.x-(cam*.7+Vw*KX);p.cheer=lerp(p.cheer,(p.fan&&goalT>0)||(ptr&&Math.abs(ptr.x-(p.x-cam*.7))<90)?1:Math.abs(d)<60?.6:0,.08);}
 // draw
 ctx.setTransform(1,0,0,1,0,0);
 const nt=clamp((cam-NIGHT0)/(NIGHT1-NIGHT0)),night=nt>=1;
 S();texFill(ctx,T.paper,-10,-2000,Vw+20,3100,.6);
 drawScene(night?PAL.night:PAL.day);
 if(nt>0&&nt<1){ // palette re-ink: a wide squeegee prints the night inks behind the blade
  ctx.save();S();const box=[-20,-1200,Vw+40,2300];ctx.clip(wipeRegion(box,'right',nt,4,40,8));drawScene(PAL.night);ctx.restore();
  pal=PAL.night;S();const fx=wipeFront(box,'right',nt,40);squeegee(ctx,[fx+10,-300],[fx+10,1040],[1,0],{roll:fx/30,beads:[{t0:0,t1:.35,color:PAL.night.sky1},{t0:.35,t1:.7,color:PAL.night.mid},{t0:.7,t1:1,color:PAL.night.road}],scale:1.2,bead:22});}
 pal=night?PAL.night:PAL.day;
 // header: the new one is pulled over the old one
 const end=goalT>0;
 if(end){drawLockup(RM?1:clamp((now-goalT-350)/1300));}
 else{const p=RM?1:clamp((now-chapT)/600),c=CHAPTERS[chap];
  if(nt>0&&nt<1){const box=[-20,-1200,Vw+40,2300],wr=wipeRegion(box,'right',nt,4,40,8),inv=new Path2D();inv.rect(-5000,-5000,10000,10000);inv.addPath(wr);
   pal=PAL.day;ctx.save();S();ctx.clip(inv,'evenodd');drawHeader(c,null,false);ctx.restore();pal=PAL.night;ctx.save();S();ctx.clip(wr);drawHeader(c,null,true);ctx.restore();}
  else if(p<1&&prevChap!==chap){const b=[0,-2000,Vw,3000],wr=wipeRegion(b,'right',p,chap);const inv=new Path2D();inv.rect(-5000,-5000,10000,10000);inv.addPath(wr);
   ctx.save();S();ctx.clip(inv,'evenodd');drawHeader(CHAPTERS[prevChap],null,night);ctx.restore();
   const box=drawHeader(c,wr,night);pullSqueegee([box[0],box[1],box[2],box[3]],p,night?'gold':'red');}
  else drawHeader(c,null,night);}
 S();texFill(ctx,T.mottle,-10,-2000,Vw+20,3100,.84,'multiply',.5,[13,7]);texFill(ctx,T.speck,-10,-2000,Vw+20,3100,.6,'source-over',.7,[5,11]);
 (raf=requestAnimationFrame(frame));}

/* ================= input ================= */
const toLocal=e=>{const r=cv.getBoundingClientRect();const s=k/dpr;return{x:(e.clientX-r.left)/s,y:(e.clientY-r.top)/s-ty/dpr/s};};
on(cv,'pointermove',e=>{ptr=toLocal(e);});
on(cv,'pointerleave',()=>{ptr=null;});
on(cv,'click',e=>{popT=now;cheerT=now;ptr=toLocal(e);});
on(skipB,'click',()=>onSkip&&onSkip(RM));
let uiChap=-1;
dotsEl.innerHTML=CHAPTERS.map((c,i)=>`<button type="button" aria-label="Chapter ${i+1}: ${c.h.replace(/"/g,'')}"></button>`).join('');
function syncUI(){uiChap=chap;playB.textContent=ended?'↺':playing?'❚❚':'▶';playB.setAttribute('aria-label',ended?'Replay story':playing?'Pause story':'Play story');
 skipB.textContent=ended?'Enter the site ↓':'Skip intro ↓';hint.style.display=ended?'none':'';[...dotsEl.children].forEach((b,i)=>b.classList.toggle('on',i<=chap));}
on(playB,'click',()=>{if(ended){ended=false;camT=0;cam=0;goalT=-1;chap=0;prevChap=0;chapT=-1e4;printed.clear();playing=true;}else playing=!playing;syncUI();});
on(dotsEl,'click',e=>{const i=[...dotsEl.children].indexOf(e.target.closest('button'));if(i<0)return;camT=CHAPTERS[i].at+1;if(i<CHAPTERS.length-1){ended=false;goalT=-1;}playing=true;syncUI();});
on(window,'keydown',e=>{if(e.target.closest('button'))return;if(e.key===' '&&story.getBoundingClientRect().top<=0&&story.getBoundingClientRect().bottom>window.innerHeight/2){e.preventDefault();playB.click();}});
on(window,'resize',()=>{resize();});
resize();chapT=-1e4;syncUI();
(raf=requestAnimationFrame(frame));
return()=>{dead=true;cancelAnimationFrame(raf);offs.forEach(f=>f());};
}
