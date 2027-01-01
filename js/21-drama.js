/* 衝突細節：裝備掉落、表情與情緒起伏、碰撞後爭執、混戰推擠（純外觀，不影響結果） */
(function(){
const R=(a,b)=>a+Math.random()*(b-a),one=a=>a[Math.random()*a.length|0];
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const mat=c=>new THREE.MeshPhongMaterial({color:c,side:THREE.DoubleSide,shininess:30});
function make(kind,c){const g=new THREE.Group(),add=(geo,m,x,y,z)=>{const o=new THREE.Mesh(geo,m);o.position.set(x||0,y||0,z||0);g.add(o);return o};
 if(kind==='cap'||kind==='helmet'){const h=kind==='helmet';add(new THREE.SphereGeometry(h?.34:.29,14,8,0,6.283,0,h?1.75:1.55),mat(c));add(new THREE.CylinderGeometry(.22,.22,.035,14,1,false,-1.2,2.4),mat(c),0,0,.22)}
 else if(kind==='glove'){const m=mat(0x8a4b1f);add(new THREE.SphereGeometry(.3,12,8),m).scale.set(1,.45,1.1);for(let i=-2;i<3;i++)add(new THREE.CylinderGeometry(.055,.065,.26,7),m,i*.11,0,.34).rotation.x=Math.PI/2}
 else add(new THREE.CylinderGeometry(.09,.045,1.5,10),mat(0xc99a5b)).rotation.z=Math.PI/2;
 return g}
const items=[];
function drop(kind,x,z,color,power){if(items.length>=24)scene.remove(items.shift().m);
 const m=make(kind,color),a=R(0,6.283),v=R(.6,1.8)*(power||1);m.position.set(x,kind==='glove'?1.1:1.6,z);m.scale.setScalar(window.PLAYERLOOK&&PLAYERLOOK.get()==='real'?.47:1.45);/* v1.19.0：寫實版用真實頭盔／手套大小（原本沿用大頭公仔尺寸，掉在地上比人還大） */scene.add(m);
 items.push({m,age:0,vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:R(1.5,3.5),sx:R(-7,7),sz:R(-7,7),t:0,rest:false})}
const face=(rig,n,s)=>{try{rig&&FACE.on!==false&&FACE.emote(rig,n,s)}catch(e){}};
const later=[],after2=(t,f)=>later.push({t,f});
const color=side=>{try{return new THREE.Color(G.teams[side].c1||G.teams[side].def.c1).getHex()}catch(e){return side?0x8e1f2f:0x152a55}};
/* 碰撞後：痛楚 → 不悅 → 指責／回嘴 → 冷靜 */
window.dramaCollision=function(r,f,lv,p){
 const off=G.half,dk=1-off;
 face(r.rig,lv>1?'pain':'frustrated',1.6);face(f.rig,lv>1?'pain':'surprise',1.6);
 if(lv<2){after2(1.2,()=>face(f.rig,'frustrated',1.4));return}
 drop('helmet',p.x,p.z,color(off),lv);drop('glove',p.x+R(-.5,.5),p.z+R(-.5,.5),0,lv);if(lv>2){drop('cap',p.x,p.z,color(dk),lv)}
 say(`<em>${r.pl.name}和${f.pl.name}激烈相撞</em>！${r.pl.name}的頭盔、${f.pl.name}的手套${lv>2?'和帽子':''}被撞飛`);
 const angry=Math.random()<(lv>2?.75:.4),A=Math.random()<.5?r:f,B=A===r?f:r,dur=lv>2?3.5:2.1;
 after2(dur,()=>{if(!PL||A.pl.out||B.pl.out)return;
  if(angry){face(A.rig,'shout',2);face(B.rig,'angry',2.2);A.rig.anim={name:'rage',t:0,dur:1.6,opt:{}};
   say(one([`<em>${A.pl.name}起身後很不高興</em>，指著${B.pl.name}理論`,`<em>${A.pl.name}</em>情緒上來了，${B.pl.name}也不退讓`]));crowdCheer(.8);after2(1.8,()=>{face(A.rig,'frustrated',1.5);face(B.rig,'sigh',1.5)})}
  else{face(A.rig,'worry',2);face(B.rig,'pain',1.4);say(`${A.pl.name}關心${B.pl.name}的狀況，兩人互相致意`)}});
};
/* 混戰 */
let br=null,clk=0,last=performance.now();
function tickBrawl(dt){
 const B=typeof EV!=='undefined'&&EV.brawl&&EV.brawl.kind!=='protest'?EV.brawl:null;
 if(!B){br=null;return}
 if(br!==B){br=B;clk=1.2;if(E.bat){const q=E.bat.rig.root.position;drop('bat',q.x,q.z,0,2);drop('helmet',q.x,q.z,color(G.half),2);say(`<em>${(E.bat.pl||{}).name||'打者'}甩掉球棒和頭盔</em>，雙方衝突爆發`)}}
 if(B.st==='done'||(clk-=dt)>0)return;clk=R(.22,.45);
 const all=[];for(const x of B.extras)all.push(x.rig);for(const f of Object.values(E.F))all.push(f.rig);if(E.bat)all.push(E.bat.rig);
 const near=all.filter(r=>Math.hypot(r.root.position.x-MOUND.x,r.root.position.z-MOUND.z)<6);
 for(let i=0;i<4&&near.length;i++)face(one(near),one(['angry','angry','shout','scream','intense','pain','surprise']),R(.7,1.6));
 if(!near.length)return;const r=one(near),q=r.root.position;
  if(Math.random()<.6)dirtPuff(q.x,q.z,R(.6,1.2));
 if(!r.anim&&!calm){r.anim={name:one(['cl_stagger','cl_stagger','cl_trip']),t:0,dur:R(.8,1.3),opt:{cx:1}};face(r,'pain',.8);
  const own=Object.values(E.F).find(f=>f.rig===r);if(own&&own.pl&&r._lost!==B&&items.length<5){r._lost=B;drop('cap',q.x,q.z,color(1-G.half),1.2);say(`<em>${own.pl.name}</em>在推擠中被撞得踉蹌，帽子掉了`)}}
 if(!calm)CAMC.shake=Math.max(CAMC.shake||0,.05);
}
(function frame(now=performance.now()){requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000);last=now;
 if(G.mode!=='play'){items.splice(0).forEach(o=>scene.remove(o.m));later.length=0;return}
 try{const brawling=typeof EV!=='undefined'&&EV.brawl;for(let i=items.length-1;i>=0;i--){const o=items[i];o.age+=dt;if(!brawling&&(o.age>8||G.phase==='windup')){scene.remove(o.m);items.splice(i,1)}}tickBrawl(dt);for(let i=later.length-1;i>=0;i--)if((later[i].t-=dt)<=0)later.splice(i,1)[0].f()}catch(e){console.error('[drama]',e)}
 for(let i=items.length-1;i>=0;i--){const o=items[i],m=o.m;o.t+=dt;
  if(o.t>12){scene.remove(m);items.splice(i,1);continue}
  if(o.t>10)m.scale.setScalar(1.45*(12-o.t)/2);
  if(o.rest)continue;o.vy-=9.8*dt;m.position.x+=o.vx*dt;m.position.y+=o.vy*dt;m.position.z+=o.vz*dt;m.rotation.x+=o.sx*dt;m.rotation.z+=o.sz*dt;
  if(m.position.y<.2){m.position.y=.2;o.vy=Math.abs(o.vy)*.3;o.vx*=.6;o.vz*=.6;o.sx*=.4;o.sz*=.4;if(o.vy<.5){o.rest=true;m.rotation.x=0;m.rotation.z=0}}}})();
})();
