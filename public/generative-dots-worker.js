/* Generative dots renderer running in a Web Worker with an OffscreenCanvas. */
/* eslint-disable */

const DOT_CONCEPTS = ["convergence","fragmentation","emergence","distribution","exchange","cooperation","collective","wave"];
const HEAT_BUCKETS = 4;
const ALPHA_BUCKETS = 3;
const BUCKETS = HEAT_BUCKETS * ALPHA_BUCKETS;
const MAX_DOTS = 7000;

function clamp01(v){ return v < 0 ? 0 : v > 1 ? 1 : v; }
function smoothstep(e0,e1,v){ if(e0===e1) return v<e0?0:1; const t=clamp01((v-e0)/(e1-e0)); return t*t*(3-2*t); }
function hashString(text){ let h=2166136261>>>0; for(let i=0;i<text.length;i++){ h^=text.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h>>>0; }
function mulberry32(seed){ let s=seed>>>0; return ()=>{ s=(s+0x6d2b79f5)>>>0; let t=s; t=Math.imul(t^(t>>>15), t|1); t^=t+Math.imul(t^(t>>>7), t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }
function ridge(d,w){ const q=d/w; return Math.exp(-q*q); }

function conceptParams(seed){
  const rnd=mulberry32(seed);
  const blobs=Array.from({length:7},(_,i)=>({cx:(i+0.5)/7+(rnd()-0.5)*0.1, cy:0.58+rnd()*0.34, r:rnd()}));
  return { ph:(seed%997)*0.0137, p2:(seed%991)*0.0173, blobs };
}
function dotFieldPoint(concept,u,v,t,seed){
  const {ph,p2,blobs}=conceptParams(seed);
  switch(concept){
    case "convergence":{const d=Math.hypot((u-0.5)*1.35,v-1.0);const main=ridge(d,0.52);const angle=Math.atan2(v-0.92,u-0.5);const streams=0.5+0.5*Math.sin(angle*7+d*14+ph+t*0.4);return {intensity:clamp01(main*(0.3+0.8*streams)),heat:clamp01(0.85-d*0.7+0.15*streams)};}
    case "fragmentation":{const q=Math.sin(u*13+ph+t*0.3)*Math.sin(v*16+ph*1.3-t*0.25)+0.5*Math.sin(u*29-ph+v*3);const shard=smoothstep(-0.15,0.35,q);const base=0.55+0.45*Math.sin(u*7+v*5+ph*2);return {intensity:clamp01(shard*base*1.15),heat:clamp01(u*0.75+shard*0.3)};}
    case "emergence":{const col=0.5+0.5*Math.sin(u*23+ph+1.4*Math.sin(u*5-p2));const top=0.28+0.36*col+0.05*Math.sin(u*8+ph+t*0.3);const d=v-(1-top);const band=ridge(d,0.14)+0.45*ridge(d-0.2,0.2);return {intensity:clamp01(band*(0.5+0.5*col)),heat:clamp01(0.22+col*0.62+v*0.22)};}
    case "distribution":{let sum=0,heat=0;for(let i=0;i<blobs.length;i++){const b=blobs[i];const dy=v-(b.cy+0.05*Math.sin(u*9+b.r*6+ph+t*0.25));const d=Math.hypot((u-b.cx)*1.9,dy);const w=ridge(d,0.16);sum+=w;heat+=w*(0.2+b.r*0.7);}return {intensity:clamp01(sum*0.85),heat:clamp01(sum>0?0.15+(heat/sum)*0.75:0.4)};}
    case "exchange":{const dL=Math.hypot((u-0.16)*1.5,v-0.86);const dR=Math.hypot((u-0.84)*1.5,v-0.82);const d=Math.min(dL,dR);const ring=ridge(Math.sin(d*19-t*0.55+ph),0.55);const ripple=0.5+0.5*Math.sin(d*30+ph-t*0.8);const bridge=ridge(v-(0.87+0.06*Math.sin(u*8+ph)),0.09)*ridge(u-0.5,0.34);return {intensity:clamp01(0.55*ring*(0.55+0.45*ripple)+0.55*bridge),heat:clamp01(0.15+0.7*(0.5+0.5*Math.sin(u*6+ph+t*0.2)))};}
    case "cooperation":{const centers=[[0.2,0.84],[0.5,0.74],[0.8,0.86]];let overlap=0,waveSum=0;for(let i=0;i<centers.length;i++){const d=Math.hypot((u-centers[i][0])*1.2,v-centers[i][1]);overlap+=ridge(d,0.3);waveSum+=0.5+0.5*Math.sin(d*24+ph+i*1.3-t*0.45);}const avgWave=waveSum/centers.length;return {intensity:clamp01((0.3+0.7*avgWave)*Math.min(1.25,overlap*1.35)),heat:clamp01(0.28+0.45*avgWave+0.25*v)};}
    case "wave":{const center=0.68+0.14*Math.sin(u*Math.PI*2+ph+t*0.2)+0.06*Math.sin(u*Math.PI*5-ph*1.4);const band=ridge(v-center,0.18)+0.45*ridge(v-center+0.22,0.24);const grain=0.5+0.5*Math.sin(u*17+ph)*Math.sin(v*21-p2);return {intensity:clamp01(band*(0.6+0.4*grain)),heat:clamp01(0.3+0.4*(1-v)+0.3*grain)};}
    default:{const center=0.72+0.12*Math.sin(u*6.5+ph+t*0.3)+0.06*Math.sin(u*13-ph);const base=ridge(v-center,0.2);const clusters=0.5+0.5*Math.sin(u*17+ph+t*0.2)*Math.sin(v*21-p2-t*0.2);return {intensity:clamp01(base*(0.5+0.5*clusters)),heat:clamp01(0.28+0.55*clusters+0.2*(1-v))};}
  }
}
function dotColorRgb(heat,mode){
  const stops = mode==="dark" ? [[8,119,216],[57,142,213],[105,184,237],[143,205,244]] : [[143,205,244],[105,184,237],[57,142,213],[8,119,216]];
  const h=clamp01(heat)*(stops.length-1);
  const i=Math.min(stops.length-2,Math.floor(h));
  const f=h-i;
  const a=stops[i], b=stops[i+1];
  return [Math.round(a[0]+(b[0]-a[0])*f), Math.round(a[1]+(b[1]-a[1])*f), Math.round(a[2]+(b[2]-a[2])*f)];
}
function dotColorCss(heat,mode,alpha){ const [r,g,b]=dotColorRgb(heat,mode); return `rgba(${r},${g},${b},${alpha})`; }

// Worker state
let canvas=null, ctx=null;
let width=0,height=0,dpr=1,cell=13,count=0;
let xArr=new Float32Array(0), yArr=new Float32Array(0), uArr=new Float32Array(0), vArr=new Float32Array(0), envArr=new Float32Array(0), curI=new Float32Array(0), curH=new Float32Array(0), dispX=new Float32Array(0), dispY=new Float32Array(0), shapeArr=new Uint8Array(0), phaseArr=new Float32Array(0), speedArr=new Float32Array(0);
let initialized=false;
const buckets=Array.from({length:BUCKETS},()=>new Float32Array(MAX_DOTS*4));
const counts=new Int32Array(BUCKETS);
const colors=new Array(BUCKETS).fill("rgba(0,0,0,0)");
let route={concept:"collective",seed:1,article:false};
let enabled=true,reduced=false,hidden=false,mode="light";
let interval=66, slowStreak=0, startTime=performance.now(), densityScale=1;
let last=0, timer=null, resizeRaf=null;
const pointer={x:0,y:0,active:false};
let finePointer=false;

function buildColors(){
  const baseAlpha = mode==="dark"?0.46:0.62;
  for(let hb=0;hb<HEAT_BUCKETS;hb++){
    for(let ab=0;ab<ALPHA_BUCKETS;ab++){
      const heat=0.2+(hb/(HEAT_BUCKETS-1))*0.74;
      const level=(ab+0.5)/ALPHA_BUCKETS;
      colors[hb*ALPHA_BUCKETS+ab]=dotColorCss(heat,mode,baseAlpha*(0.32+0.68*level));
    }
  }
}
function resize(){
  width=Math.max(1, (self._w||window.innerWidth));
  // width/height provided via messages; use stored
}
function doResize(w,h,dp){
  width=Math.max(1,w); height=Math.max(1,h); dpr=Math.min(dp||1, width<700?1.5:1.75);
  canvas.width=Math.round(width*dpr); canvas.height=Math.round(height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const desktop=width>=900;
  cell=width<700?15:width>1700?15:13;
  let cols=Math.ceil(width/cell), rows=Math.ceil(height/cell);
  while(cols*rows>21000){ cell+=1; cols=Math.ceil(width/cell); rows=Math.ceil(height/cell); }
      const xs=[],ys=[],us=[],vs=[],envs=[],shapes=[],phases=[],speeds=[];
  const halfSafe=344+44; const cx=width/2;
  for(let row=0;row<rows;row++){
    const y=(row+0.5)*cell; const v=y/height;
    for(let col=0;col<cols;col++){
      const x=(col+0.5)*cell; const u=x/width; const edge=Math.min(u,1-u);
      let envelope=0;
      if(desktop){
        const sideMask=Math.max(smoothstep(cx-halfSafe,0,x), smoothstep(cx+halfSafe,width,x));
        const vProfile=0.42+0.48*smoothstep(0.52,1,v)+0.26*smoothstep(0.18,0,v);
        const topBand=smoothstep(0,50,y)*(1-smoothstep(50,100,y))*smoothstep(0.02,0.25,edge)*0.6;
        const bottomBand=smoothstep(height-100,height-50,y)*smoothstep(0.02,0.25,edge)*0.6;
        envelope=Math.max(sideMask*vProfile, topBand, bottomBand);
      } else {
        const top=smoothstep(0.3,0,edge)*smoothstep(0.16,0,v);
        const bottom=smoothstep(0.84,1,v)*smoothstep(0.04,0.3,edge)*0.55;
        envelope=Math.max(top,bottom);
      }
      if(envelope<0.04) continue;
      xs.push(x); ys.push(y); us.push(u); vs.push(v); envs.push(envelope);
      const hv=(Math.sin(x*0.13+y*0.07)*43758.5453)%1; const hh=hv<0?hv+1:hv;
      shapes.push(Math.floor(hh*4)); phases.push(hh*Math.PI*2); speeds.push(0.6+hh*0.9);
      if(xs.length>=MAX_DOTS) break;
    }
    if(xs.length>=MAX_DOTS) break;
  }
  count=xs.length;
  xArr=Float32Array.from(xs); yArr=Float32Array.from(ys); uArr=Float32Array.from(us); vArr=Float32Array.from(vs); envArr=Float32Array.from(envs);
  shapeArr=Uint8Array.from(shapes); phaseArr=Float32Array.from(phases); speedArr=Float32Array.from(speeds);
  curI=new Float32Array(count); curH=new Float32Array(count); dispX=new Float32Array(count); dispY=new Float32Array(count); initialized=false;
}
function computeTarget(i,t,out){
  const field=dotFieldPoint(route.concept,uArr[i],vArr[i],t,route.seed);
  let target=envArr[i]*densityScale*(0.24+0.96*field.intensity);
  if(finePointer && pointer.active){
    const dx=xArr[i]-pointer.x; const dy=yArr[i]-pointer.y; const d2=dx*dx+dy*dy;
    if(d2<40000) target+=Math.exp(-d2/22500)*0.34*densityScale;
  }
  out.i = target>1?1:target<0?0:target;
  const heat=0.1+field.heat*0.74+(out.i-0.4)*0.26;
  out.h = heat>1?1:heat<0?0:heat;
}
function renderFrame(t,animate,dt){
  densityScale = route.article ? (width<900?0.62:0.74) : 1;
  const ease = animate ? 1-Math.exp(-dt*1.15) : 1;
  counts.fill(0);
  const out={i:0,h:0};
  const pointerActive = finePointer && pointer.active;
  const RADIUS = 200, STRENGTH = 26, spring = 0.18;
  for(let i=0;i<count;i++){
    computeTarget(i,t,route,out);
    if(!initialized){ curI[i]=out.i; curH[i]=out.h; }
    else { curI[i]+=(out.i-curI[i])*ease; curH[i]+=(out.h-curH[i])*ease; }
    let targetDx=0, targetDy=0, prox=0;
    if(pointerActive){
      const dx=xArr[i]-pointer.x; const dy=yArr[i]-pointer.y; const dist=Math.hypot(dx,dy);
      if(dist<RADIUS && dist>0.001){ prox=1-dist/RADIUS; const falloff=prox*prox; targetDx=(dx/dist)*falloff*STRENGTH; targetDy=(dy/dist)*falloff*STRENGTH; }
    }
    if(!initialized){ dispX[i]=targetDx; dispY[i]=targetDy; }
    else { dispX[i]+=(targetDx-dispX[i])*spring; dispY[i]+=(targetDy-dispY[i])*spring; }
    const intensity=Math.min(1, curI[i] + (pointerActive ? prox*0.22 : 0));
    if(intensity<0.055) continue;
    const size=cell*(0.14+0.42*intensity)*(pointerActive ? 1+prox*0.4 : 1);
    if(size<1.1) continue;
    let hb=(curH[i]*HEAT_BUCKETS)|0;
    if(hb>HEAT_BUCKETS-1) hb=HEAT_BUCKETS-1; else if(hb<0) hb=0;
    let ab=(intensity*ALPHA_BUCKETS)|0;
    if(ab>ALPHA_BUCKETS-1) ab=ALPHA_BUCKETS-1; else if(ab<0) ab=0;
    const b=hb*ALPHA_BUCKETS+ab;
    const n=counts[b]++;
    const arr=buckets[b]; const o=n*4;
    const pulse=1+0.12*Math.sin(t*speedArr[i]+phaseArr[i]);
    const animatedSize=size*pulse; const ah=animatedSize/2;
    const rx=xArr[i]+dispX[i]; const ry=yArr[i]+dispY[i];
    arr[o]=rx-ah; arr[o+1]=ry-ah; arr[o+2]=animatedSize; arr[o+3]=shapeArr[i];
  }
  initialized=true;
  ctx.clearRect(0,0,width,height);
  for(let b=0;b<BUCKETS;b++){
    const n=counts[b]; if(!n) continue;
    const arr=buckets[b]; ctx.fillStyle=colors[b];
    for(let k=0;k<n;k++){
      const o=k*4; const x=arr[o], y=arr[o+1], s=arr[o+2], shape=arr[o+3]|0;
      if(shape===1){ ctx.beginPath(); ctx.arc(x+s/2,y+s/2,s/2,0,Math.PI*2); ctx.fill(); }
      else if(shape===2){ const cx=x+s/2, cy=y+s/2, r=s/2; ctx.beginPath(); ctx.moveTo(cx,cy-r); ctx.lineTo(cx+r,cy); ctx.lineTo(cx,cy+r); ctx.lineTo(cx-r,cy); ctx.closePath(); ctx.fill(); }
      else if(shape===3){ const cx=x+s/2, cy=y+s/2, r=s/2, t2=Math.max(1,s*0.28); ctx.fillRect(cx-t2/2,cy-r,t2,s); ctx.fillRect(cx-r,cy-t2/2,s,t2); }
      else { ctx.fillRect(x,y,s,s); }
    }
  }
}
function clear(){ ctx.clearRect(0,0,width,height); }
function shouldRun(){ return enabled && !reduced && !hidden; }
function stop(){ if(timer){ clearTimeout(timer); timer=null; } last=0; }
function drawStatic(){ stop(); if(!width) return; if(!enabled){ clear(); return;} renderFrame(0,false,0); }
function schedule(){
  if(timer || !shouldRun()) return;
  timer=setTimeout(()=>{
    timer=null;
    if(!shouldRun()) return;
    const now=performance.now();
    if(last && now-last < interval){ schedule(); return; }
    const dt = last ? Math.min(0.2,(now-last)/1000) : 0.05;
    last=now;
    const t0=performance.now();
    renderFrame((now-startTime)/1000+17,true,dt);
    const cost=performance.now()-t0;
    if(cost>13) slowStreak+=1; else slowStreak=Math.max(0,slowStreak-1);
    if(slowStreak>8 && interval<66){ interval=66; slowStreak=0; }
    schedule();
  }, interval);
}
function start(){ if(timer || !shouldRun()) return; last=0; schedule(); }

self.onmessage = (e) => {
  const m=e.data;
  switch(m.type){
    case "init": {
      canvas=m.canvas; ctx=canvas.getContext("2d",{alpha:true});
      finePointer=!!m.finePointer;
      reduced=!!m.reduced; enabled=!!m.enabled; mode=m.mode||"light"; hidden=!!m.hidden;
      route=m.route||route; interval=m.interval||66;
      buildColors();
      doResize(m.width,m.height,m.dpr);
      startTime=performance.now();
      if(enabled && !reduced && !hidden) start(); else drawStatic();
      initialized=false;
      self.postMessage({type:"ready"});
      break;
    }
    case "resize": {
      const oldCount=count;
      doResize(m.width,m.height,m.dpr);
      if(!shouldRun() || !oldCount) drawStatic(); else start();
      break;
    }
    case "route": {
      route=m.route||route;
      if(!shouldRun()) drawStatic();
      break;
    }
    case "theme": {
      if(m.mode===mode) break;
      mode=m.mode; buildColors();
      if(!shouldRun()) drawStatic();
      break;
    }
    case "enabled": {
      const prev=enabled; enabled=!!m.enabled;
      if(!enabled){ stop(); clear(); }
      else if(!prev || !timer){ if(reduced||hidden) drawStatic(); else start(); }
      break;
    }
    case "reduced": {
      reduced=!!m.reduced;
      if(reduced) drawStatic(); else if(enabled) { last=0; start(); }
      break;
    }
    case "visibility": {
      hidden=!!m.hidden;
      if(hidden) stop(); else if(enabled && !reduced){ last=0; start(); }
      break;
    }
    case "pointer": {
      pointer.x=m.x||0; pointer.y=m.y||0; pointer.active=!!m.active;
      break;
    }
    case "destroy": {
      stop(); self.close();
      break;
    }
  }
};
