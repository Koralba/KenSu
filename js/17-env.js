(function(){
const R=(a,b)=>a+Math.random()*(b-a),root=new THREE.Group(),wxG=new THREE.Group();scene.add(root,wxG);
const lam=c=>new THREE.MeshLambertMaterial({color:c}),basic=(c,o)=>new THREE.MeshBasicMaterial({color:c,transparent:o<1,opacity:o,depthWrite:o>=1});
const add=(p,geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);p.add(m);return m};
const wallAt=(deg,off)=>{const a=deg*Math.PI/180,r=wallRadius(deg)+(off||0);return[Math.sin(a)*r,-Math.cos(a)*r]};
function build(){
 /* 指導區白線、打擊準備圈、本壘周圍土粒（v1.6.0：移除牆後旗子／黃色管線與球桶） */
 for(const sx of [-1,1]){
  const box=new THREE.Group();box.position.set(sx*(H+3.4),.03,-H+3.4);box.rotation.y=-sx*Math.PI/4;root.add(box);
  [[0,-2.5,1.6,.09],[0,2.5,1.6,.09],[-.8,0,.09,5],[.8,0,.09,5]].forEach(([x,z,w,h])=>add(box,new THREE.BoxGeometry(w,.01,h),basic(0xf4f1e8,.85),x,0,z));
  add(root,new THREE.CircleGeometry(1.1,28),lam(0xa8663c),sx*7.6,.025,6.4).rotation.x=-Math.PI/2;
  add(root,new THREE.RingGeometry(1.02,1.12,28),basic(0xffffff,.7),sx*7.6,.032,6.4).rotation.x=-Math.PI/2;
 }
 const p=[],c=[],col=new THREE.Color();for(let i=0;i<2600;i++){const a=R(0,6.283),r=Math.sqrt(Math.random())*3.6;p.push(Math.cos(a)*r,.028,Math.sin(a)*r);col.setHSL(.06,R(.35,.55),R(.2,.55));c.push(col.r,col.g,col.b)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));root.add(new THREE.Points(g,new THREE.PointsMaterial({size:.05,vertexColors:true})));
}
const dot=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
const sprite=(color,blend)=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:dot,color,transparent:true,opacity:0,depthWrite:false,blending:blend||THREE.NormalBlending}));wxG.add(s);return s};
/* 濕地面、水窪、雨滴漣漪、薄霧、風沙、看台閃光燈 */
const flat=m=>{m.rotation.x=-Math.PI/2;return m};
const sheen=flat(add(wxG,new THREE.CircleGeometry(75,48),basic(0x0b1a2e,0),0,.09,-20));sheen.material.polygonOffset=true;sheen.material.polygonOffsetFactor=-4;sheen.material.polygonOffsetUnits=-4;
const spot=()=>{const a=R(-1,1),r=R(3,42);return[Math.sin(a)*r+R(-3,3),-Math.cos(a)*r+R(0,9)]};
const puddles=Array.from({length:22},()=>{const[x,z]=spot(),m=flat(add(wxG,new THREE.CircleGeometry(1,20),basic(0x9fc0e0,0),x,.11,z));m.scale.set(R(.6,1.8),R(.3,.9),1);return m});
const rings=Array.from({length:110},()=>{const m=flat(add(wxG,new THREE.RingGeometry(.7,1,14),basic(0xe4f2ff,0),0,.13,0));m.userData.t=Math.random();return m});
const mist=Array.from({length:14},()=>{const s=sprite(0xc4d2e2);s.position.set(R(-40,40),R(.8,3),R(-55,-15));s.scale.set(R(14,26),R(3,6),1);return s});
const dust=Array.from({length:40},()=>{const s=sprite(0xd9ab76);s.position.set(R(-25,25),R(.15,1.4),R(-30,8));s.userData.v=R(.5,1.3);return s});
const flashes=Array.from({length:26},()=>{const s=sprite(0xffffff,THREE.AdditiveBlending);s.userData.t=0;return s});
const bolt=document.createElement('div');bolt.style.cssText='position:absolute;inset:0;pointer-events:none;background:#dbe8ff;opacity:0';$('gl').after(bolt);
setTimeout(()=>{if(window.ATMOS)ATMOS.hide.push(sheen,...puddles,...rings)},0);
let wet=0,last=performance.now(),built=false,next=8;
function tick(now){
 requestAnimationFrame(tick);
 const dt=Math.min(.25,(now-last)/1000),t=now/1000;last=now;
 if(!built){try{build();built=true}catch(e){console.error('[env]',e);built=true}}
 const w=G.wx||{},on=G.mode==='play'&&G.wxOn!==false&&!w.dome,rain=on?G.rain||0:0,spd=on?w.spd||0:.5,night=!!G.night;
 wet=clamp(wet+(rain>.06?dt*rain*.07:-dt*(night?.004:.008)*(1+(w.spd||0)*.15)),0,1);if(!on)wet=0;
 const dir=(w.dir||0)*Math.PI/180,wind=clamp(spd/10,0,1);
 sheen.material.opacity=wet*.2;
 puddles.forEach((m,i)=>{m.material.opacity=clamp(wet*2.2-.5-i*.04,0,1)*(night?.2:.3)});
 const nr=window.ATMOS&&ATMOS.on?0:rain>.06?Math.round(rings.length*clamp(rain,0,1)):0;
 rings.forEach((m,i)=>{m.visible=i<nr;if(!m.visible)return;let u=m.userData.t+dt*2.6;if(u>=1){u%=1;const[x,z]=spot();m.position.x=x;m.position.z=z}m.userData.t=u;m.scale.setScalar(.15+u*(.45+rain*.6));m.material.opacity=(1-u)*.65});
 const fog=clamp((rain-.3)*1.2,0,.5)+(/haze|monsoon|plum/.test(G.sc||'')?.14:0);
 mist.forEach((s,i)=>{s.material.opacity+=((on?fog*.45:0)-s.material.opacity)*Math.min(1,dt*.3);s.position.x+=dt*(.4+wind*3);if(s.position.x>45)s.position.x=-45});
 const dry=on&&wet<.05&&spd>3.5;
 dust.forEach(s=>{s.material.opacity=dry?wind*.3*(.5+.5*Math.sin(t*2+s.position.z)):0;s.position.x+=Math.sin(dir)*dt*spd*s.userData.v*.8;s.position.z-=Math.cos(dir)*dt*spd*.4;s.scale.setScalar(.3+wind*.9);if(Math.abs(s.position.x)>26)s.position.x=-Math.sign(s.position.x)*25;if(s.position.z<-30||s.position.z>8)s.position.z=R(-28,6)});
 flashes.forEach(s=>{s.userData.t-=dt;if(s.userData.t<=0&&night&&rain<.3&&Math.random()<dt*.25){const[x,z]=wallAt(R(-75,75),R(4,13));s.position.set(x,R(3.5,8),z);s.userData.t=.14;s.scale.setScalar(R(.6,1.3))}s.material.opacity=Math.max(0,s.userData.t/.14)});
 if(!(window.ATMOS&&ATMOS.on)&&rain>=.8&&(next-=dt)<=0){next=R(6,16);if(!matchMedia('(prefers-reduced-motion:reduce)').matches&&bolt.animate)bolt.animate([{opacity:0},{opacity:.45},{opacity:.05},{opacity:.28},{opacity:0}],{duration:520})}
}
requestAnimationFrame(tick);
})();

/* 彩虹：主虹（紅在外）＋淡霓（順序相反）＋兩者間的暗帶，弧內較亮，兩腳較鮮明、頂端較淡 */
{ let cv=null,key='';
const build=(W,H)=>{
 cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d'),{cx,cy,R,ky}=rbGeom(W,H);
 g.save();g.translate(cx,cy);g.scale(1,ky);
 const band=(r0,r1,stops)=>{const q=g.createRadialGradient(0,0,r0,0,0,r1);stops.forEach(([t,c])=>q.addColorStop(t,`rgba(${c})`));g.fillStyle=q;g.beginPath();g.arc(0,0,r1,0,7);g.arc(0,0,r0,0,7,true);g.fill()};
 band(R*.55,R*.925,[[0,'255,255,255,0'],[.7,'255,250,245,.05'],[1,'255,250,245,.13']]);
 band(R*.9,R*.925,[[0,'190,150,255,0'],[.5,'190,150,255,.1'],[1,'150,230,190,0']]);      // 附屬虹
 band(R*.92,R,[[0,'130,80,220,0'],[.16,'125,95,235,.22'],[.31,'70,140,255,.3'],[.46,'70,215,150,.34'],[.61,'250,235,90,.42'],[.76,'255,160,60,.42'],[.89,'245,75,65,.36'],[1,'235,60,60,0']]);
 band(R*1.005,R*1.13,[[0,'20,30,60,0'],[.3,'20,30,60,.08'],[.75,'20,30,60,.08'],[1,'20,30,60,0']]);      // 亞歷山大暗帶
 band(R*1.13,R*1.23,[[0,'235,70,70,0'],[.18,'245,90,70,.13'],[.4,'250,225,100,.13'],[.62,'80,205,160,.11'],[.82,'100,110,235,.09'],[1,'130,80,220,0']]);
 g.restore();
 g.globalCompositeOperation='destination-in';
 const h=g.createLinearGradient(0,0,W,0);[[0,1],[.22,.9],[.5,.55],[.68,.7],[1,.95]].forEach(([t,a])=>h.addColorStop(t,`rgba(0,0,0,${a})`));g.fillStyle=h;g.fillRect(0,0,W,H);
 const v=g.createLinearGradient(0,0,0,H);[[0,1],[.3,.9],[.5,0],[1,0]].forEach(([t,a])=>v.addColorStop(t,`rgba(0,0,0,${a})`));g.fillStyle=v;g.fillRect(0,0,W,H);
};
window.drawRainbowFx=(c,W,H)=>{
 const rb=G.rb||0;if(rb<.01||G.night||!(W>8&&H>8))return;
 if(key!==W+'x'+H){build(W,H);key=W+'x'+H}
 c.save();c.globalAlpha=clamp(rb,0,1)*(.94+.06*Math.sin(performance.now()*.0007));c.drawImage(cv,0,0);c.restore();
};}
