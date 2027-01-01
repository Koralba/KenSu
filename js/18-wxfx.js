/* 天氣畫面升級：分層連續雨絲、地面水花、鏡頭水珠、雨後滴水、強風落葉、晴天光束（純外觀） */
(function(){
const R=(a,b)=>a+Math.random()*(b-a),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const LAYER=[{n:520,v:.9,len:.022,w:.7,a:.28},{n:260,v:1.35,len:.045,w:1.1,a:.42},{n:70,v:2,len:.1,w:2,a:.3}];
const drops=LAYER.map(l=>Array.from({length:l.n},()=>({x:R(-.2,1.2),y:R(-.1,1),k:R(.75,1.25)})));
const splash=[],lens=[],leaves=Array.from({length:22},()=>({x:R(0,1),y:R(.35,.95),p:R(0,7),s:R(3,7),h:R(20,48)}));
let last=performance.now(),slant=0,wet=0,sun=0,vr=0,pre=0,gustK=0,steam=0;
const ease=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)};
/* 柔邊雲霧貼圖（預先產生一次） */
const puff=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');for(let i=0;i<70;i++){const x=R(60,196),y=R(80,176),s=R(22,58),q=g.createRadialGradient(x,y,0,x,y,s);q.addColorStop(0,'rgba(255,255,255,.14)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,256,256)}return c})();
/* 雲影：貼在球場地面，隨風緩慢飄移 */
const tex=new THREE.CanvasTexture(puff),shade=Array.from({length:6},(_,i)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:tex,color:0x000814,transparent:true,opacity:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6}));m.rotation.x=-Math.PI/2;m.position.set(-90+i*36,.16+i*.002,R(-80,0));m.scale.set(R(45,75),R(30,50),1);scene.add(m);return m});
const curtains=Array.from({length:7},(_,i)=>({x:i/7,y:R(.02,.45),s:R(.5,.9),v:R(.7,1.3)}));
window.drawRain=function(c,W,H){
 const now=performance.now(),dt=Math.min(.05,(now-last)/1000),t=now/1000;last=now;
 const w=G.wx||{},off=!G.wxOn||w.dome||w.off,raw=off?0:rainK();vr=off?0:vr+(raw-vr)*Math.min(1,dt*.8);const r=vr,spd=off?0:w.spd||0,dpr=W/VW(),night=!!G.night;
 wet=off?0:clamp(wet+(r>.06?dt*.08:-dt*(night?.008:.018)*(1+spd*.15)),0,1);
 slant+=(Math.sin((w.dir||0)*Math.PI/180)*Math.min(spd,10)*.045-slant)*dt*1.5;
 pre+=((!off&&(G.rainT||0)>.06&&r<.1&&(G.cloud||0)>.45?1:0)-pre)*dt*.35;
 gustK+=((spd>4&&wet<.3?1:0)-gustK)*dt*.5;
 steam+=((!off&&r<.04&&wet>.25&&!night&&(G.cloud||0)<.6&&(w.temp||0)>=26?1:0)-steam)*dt*.15;
 const cl=off||night?0:G.cloud||0,sh=ease(.12,.35,cl)*(1-ease(.6,.85,cl))*.34;
 shade.forEach(m=>{m.material.opacity+=(sh-m.material.opacity)*Math.min(1,dt*.6);m.visible=m.material.opacity>.005;m.position.x+=dt*(.5+spd*.55)*(slant<0?-1:1);if(m.position.x>110)m.position.x=-110;if(m.position.x<-110)m.position.x=110});
 const gust=1+.22*Math.sin(t*.7)*Math.sin(t*1.9);
 sun+=((!off&&!night&&r<.02&&(G.cloud||0)<.35?1:0)-sun)*dt*.4;
 c.save();c.lineCap='round';
 if(sun>.02){c.globalCompositeOperation='lighter';
  const q=c.createRadialGradient(W*.86,-H*.08,0,W*.86,-H*.08,H*.95);q.addColorStop(0,`rgba(255,226,160,${.22*sun})`);q.addColorStop(1,'rgba(255,200,120,0)');c.fillStyle=q;c.fillRect(0,0,W,H);
  for(let i=0;i<4;i++){const x=W*(.3+i*.17)+Math.sin(t*.13+i*2)*W*.03;c.fillStyle=`rgba(255,235,185,${sun*(.018+.012*Math.sin(t*.3+i))})`;c.beginPath();c.moveTo(W*.86,-H*.08);c.lineTo(x-W*.05,H);c.lineTo(x+W*.02,H);c.fill()}
  c.globalCompositeOperation='source-over'}
 const fade=ease(.015,.12,r);
 if(r>.015){c.globalAlpha=fade*ease(.2,.8,r)*(night?.13:.2);curtains.forEach(k=>{k.x=(k.x+dt*(.012+spd*.006)*k.v*(slant<0?-1:1)+1)%1;const s=k.s*W*.7;c.drawImage(puff,k.x*(W+s)-s,k.y*H-s*.3,s,s*.75)});c.globalAlpha=1}
 if(r>.015){c.globalAlpha=fade;
  const haze=c.createLinearGradient(0,0,0,H),m=night?'105,128,168':'158,176,198';
  haze.addColorStop(0,`rgba(20,32,52,${r*.2})`);haze.addColorStop(.42,`rgba(${m},${.05+r*.15})`);haze.addColorStop(1,`rgba(${m},${r*.03})`);c.fillStyle=haze;c.fillRect(0,0,W,H);
  if(!(window.ATMOS&&ATMOS.on))LAYER.forEach((l,i)=>{
   const n=Math.floor(l.n*Math.min(1,fade*.12+r*1.05)*(i===2?ease(.25,.85,r):1)*gust),size=.45+r*.75;
   c.strokeStyle=`rgba(${night?'226,236,255':'208,228,250'},${l.a*(.6+r*.45)})`;c.lineWidth=l.w*dpr*(.6+r*.6);c.beginPath();
   for(let j=0;j<Math.min(n,l.n);j++){const d=drops[i][j],v=l.v*d.k*(.55+r*.7);d.y+=v*dt;d.x+=v*slant*dt*H/W;
    if(d.y>1){d.y=-l.len;d.x=R(-.3,1.3)}
    const x=d.x*W,y=d.y*H,len=l.len*H*size*d.k;c.moveTo(x,y);c.lineTo(x-len*slant,y-len)}
   c.stroke()});
  for(let k=r*90*dt+Math.random();k>=1;k--)splash.push({x:R(0,W),y:H*R(.52,1),a:0});
  if(!calm&&r>.45&&lens.length<14&&Math.random()<dt*r*2.5)lens.push({x:R(0,W),y:R(0,H),s:R(4,13)*dpr,a:1});
  c.globalAlpha=1}
 if(pre>.02){for(let k=pre*14*dt+Math.random();k>=1;k--)splash.push({x:R(0,W),y:H*R(.55,1),a:0});
  c.strokeStyle=`rgba(215,232,250,${pre*.4})`;c.lineWidth=1.6*dpr;c.beginPath();for(let j=0;j<18;j++){const x=(j*.618%1)*W,y=((t*(.9+j%4*.12)+j*.29)%1)*H;c.moveTo(x,y);c.lineTo(x-slant*H*.04,y-H*.04)}c.stroke()}
 if(steam>.02)for(let i=0;i<9;i++){const u=(t*.05+i*.111)%1,s=W*(.12+u*.12);c.globalAlpha=steam*Math.sin(u*Math.PI)*.22;c.drawImage(puff,(i*.618%1)*W-s/2+Math.sin(t*.4+i)*20*dpr,H*(.82-u*.22)-s*.3,s,s*.55)}
 c.globalAlpha=1;
 for(let i=splash.length-1;i>=0;i--){const s=splash[i];s.a+=dt*4;if(s.a>=1){splash.splice(i,1);continue}
  const k=clamp((s.y/H-.45)*2,.15,1)*dpr,u=s.a;c.strokeStyle=`rgba(220,236,255,${(1-u)*.55})`;c.lineWidth=k;
  c.beginPath();c.ellipse(s.x,s.y,(2+u*11)*k,(.6+u*3)*k,0,0,7);c.stroke();
  c.fillStyle=`rgba(235,245,255,${(1-u)*.7})`;for(const q of[-1,0,1])c.fillRect(s.x+q*u*9*k,s.y-Math.sin(u*3.14)*(q?7:12)*k,1.4*k,1.4*k)}
 for(let i=lens.length-1;i>=0;i--){const d=lens[i];d.a-=dt*(r>.3?.22:.5);d.y+=dt*d.s*(d.s>9*dpr?3:.3);if(d.a<=0){lens.splice(i,1);continue}
  const q=c.createRadialGradient(d.x-d.s*.3,d.y-d.s*.35,0,d.x,d.y,d.s);q.addColorStop(0,`rgba(255,255,255,${.28*d.a})`);q.addColorStop(.55,`rgba(170,200,235,${.07*d.a})`);q.addColorStop(.9,`rgba(10,20,40,${.2*d.a})`);q.addColorStop(1,'rgba(10,20,40,0)');
  c.fillStyle=q;c.beginPath();c.ellipse(d.x,d.y,d.s*.85,d.s,0,0,7);c.fill()}
 if(r<.05&&wet>.15){c.fillStyle=`rgba(220,238,255,${wet*.5})`;for(let i=0;i<18;i++){const u=(t*.55+i*.37)%1;c.fillRect((i*.618%1)*W,H*(.13+u*u*.2),1.3*dpr,5*dpr*u)}}
 if(!calm&&gustK>.02){c.globalAlpha=gustK;const dir=Math.sin((w.dir||0)*Math.PI/180)>=0?1:-1;
  leaves.slice(0,Math.max(0,Math.floor((spd-2)*4))).forEach(l=>{l.x+=dir*dt*spd*.025*(l.s/5);l.p+=dt*spd*.8;if(l.x>1.05)l.x=-.05;if(l.x<-.05)l.x=1.05;
   c.fillStyle=`hsla(${l.h},55%,${night?32:48}%,.8)`;c.beginPath();c.ellipse(l.x*W,l.y*H+Math.sin(l.p)*14*dpr,l.s*dpr,l.s*dpr*.45*Math.abs(Math.cos(l.p*.7))+1,l.p,0,7);c.fill()})}
 c.restore();
};
})();
