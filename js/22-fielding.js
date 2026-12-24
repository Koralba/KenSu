/* 守備動作細節：預備蹲姿與墊步、眼睛追球、跑動前傾與過彎側身、舉手套迎球、接球緩衝、接殺後握拳。
   只在繪製當下疊加、畫完立即還原：不影響守備判定與原有動畫 */
(function(){
const st=new WeakMap(),undo=[],v=new THREE.Vector3(),bp=new THREE.Vector3(),prevB=new THREE.Vector3();
let last=performance.now(),ballUp=false;
const add=(o,k,d)=>{if(o&&d){undo.push(o,k,o[k]);o[k]+=d}};
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const has=(a,o)=>{while(o){if(o===a)return true;o=o.parent}return false};
function pose(f,dt,now){
 const r=f.rig;if(!r||!r.root||!r.root.visible||(f.pl&&f.pl.out))return;
 let s=st.get(r);if(!s)st.set(r,s={x:r.root.position.x,z:r.root.position.z,vx:0,vz:0,ready:0,reach:0,catch:0,pump:0,had:f.hasBall,ph:Math.random()*6});
 const p=r.root.position,vx=(p.x-s.x)/dt,vz=(p.z-s.z)/dt,sp=Math.hypot(vx,vz),jump=sp>25;
 const ax=jump?0:(sp-Math.hypot(s.vx,s.vz))/dt,turn=jump||sp<1.5?0:wrap(Math.atan2(vx,vz)-Math.atan2(s.vx,s.vz))/dt;
 s.x=p.x;s.z=p.z;s.vx+=((jump?0:vx)-s.vx)*Math.min(1,dt*12);s.vz+=((jump?0:vz)-s.vz)*Math.min(1,dt*12);
 const P=f.pos==='P',C=f.pos==='C',free=!r.anim,still=sp<.5,live=typeof PL!=='undefined'&&!!PL;
 const glove=has(r.armL,r.glove)?r.armL:r.armR,side=glove===r.armL?1:-1;
 if(f.hasBall&&!s.had&&!P){s.catch=1;if(live&&PL.caught&&Math.hypot(p.x,p.z)>40)s.pump=2.1}s.had=f.hasBall;
 s.catch=Math.max(0,s.catch-dt*2.8);s.pump=Math.max(0,s.pump-dt);
 const pa=E.F.P&&E.F.P.rig.anim,pitching=!live&&pa&&pa.name==='pitch';
 const ready=!P&&!C&&free&&still&&!live&&G.phase!=='brawl'?(pitching?1:.45):0;
 s.ready+=(ready-s.ready)*Math.min(1,dt*7);
 const k=s.ready,hop=pitching&&!P&&!C&&free?Math.max(0,Math.sin((pa.t/(pa.dur||1)-.5)*Math.PI*3.3))*(pa.t/(pa.dur||1)>.5&&pa.t/(pa.dur||1)<.8?1:0):0;
 const idle=Math.sin(now*.0016+s.ph);
 add(r.torso.rotation,'x',k*.3);add(r.body.position,'y',-k*.09+hop*.16+k*idle*.012);
 add(r.legL.rotation,'z',k*.17);add(r.legR.rotation,'z',-k*.17);
 add(r.armL.rotation,'x',-k*.55);add(r.armR.rotation,'x',-k*.55);add(r.head.rotation,'x',-k*.22);
 /* 跑動 */
 if(free&&sp>1){add(r.torso.rotation,'x',Math.max(-.22,Math.min(.3,ax*.018))+Math.min(sp,9)*.012);add(r.body.rotation,'z',Math.max(-.22,Math.min(.22,-turn*sp*.012)))}
 /* 追球視線與迎球 */
 let reach=0;
 if(ballMesh.visible&&G.phase!=='brawl'){
  r.root.getWorldQuaternion(q);v.copy(bp).sub(p);const dist=Math.hypot(v.x,v.z);v.applyQuaternion(q.invert());
  if(free&&dist<70){const yaw=Math.atan2(v.x,v.z);if(Math.abs(yaw)<2){add(r.head.rotation,'y',Math.max(-.8,Math.min(.8,yaw))*.8);add(r.head.rotation,'x',-Math.max(0,Math.min(.55,Math.atan2(bp.y-1.6,dist+.01))))}}
  if(live&&free&&!f.hasBall&&!P&&dist<5.5&&bp.distanceTo(prevB)>.02)reach=1-Math.max(0,dist-1.5)/4}
 s.reach+=(reach-s.reach)*Math.min(1,dt*9);
 if(s.reach>.01){const high=Math.max(0,Math.min(1,(bp.y-.4)/3));
  add(glove.rotation,'x',-s.reach*(.75+high*1.8));add(r.torso.rotation,'x',s.reach*(1-high)*.35);add(r.body.position,'y',-s.reach*(1-high)*.12)}
 /* 接球緩衝與握拳 */
 if(s.catch){const u=Math.sin(s.catch*Math.PI);add(glove.rotation,'x',-u*.7);add(glove.rotation,'z',-side*u*.3);add(r.torso.rotation,'x',u*.18);add(r.body.position,'y',-u*.1)}
 if(s.pump&&free){const u=Math.min(1,s.pump*2,(2.1-s.pump)*3),a=glove===r.armL?r.armR:r.armL;add(a.rotation,'x',-u*(2.1+Math.sin(s.pump*14)*.35));add(r.head.rotation,'x',-u*.15)}
}
const q=new THREE.Quaternion(),_render=renderer.render;
renderer.render=function(sc,cam){
 if(sc!==scene||G.mode!=='play')return _render.apply(this,arguments);
 const now=performance.now(),dt=Math.max(.001,Math.min(.05,(now-last)/1000));last=now;
 try{bp.copy(ballMesh.position);for(const f of Object.values(E.F))pose(f,dt,now);prevB.copy(bp)}catch(e){console.error('[fielding]',e)}
 window.__fpose=undo.length/3;
 const out=_render.apply(this,arguments);
 for(let i=undo.length-3;i>=0;i-=3)undo[i][undo[i+1]]=undo[i+2];undo.length=0;
 return out};
})();
