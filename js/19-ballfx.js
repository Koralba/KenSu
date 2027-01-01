/* 擊球畫面細節（純外觀，不影響判定）：轉播軌跡線、球體旋轉、落地噴土／濺草／濺水、滾動揚塵、撞牆碎屑、落地痕 */
(function(){
const R=(a,b)=>a+Math.random()*(b-a),root=new THREE.Group();scene.add(root);
const tex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'#fff');q.addColorStop(.5,'rgba(255,255,255,.75)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
const pool=Array.from({length:150},()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,opacity:0}));s.visible=false;root.add(s);return{s,life:0}});
let pi=0;
function emit(p,n,col,size,up,out,vx,vz,life,grav,grow){for(let i=0;i<n;i++){const q=pool[pi=(pi+1)%pool.length],a=R(0,6.283),h=R(0,out);
 q.s.position.set(p.x+R(-.15,.15),Math.max(.08,p.y),p.z+R(-.15,.15));q.s.material.color.setHex(col);q.s.visible=true;
 Object.assign(q,{life:life*R(.7,1.2),max:life,vx:Math.cos(a)*h+vx,vy:up*R(.3,1),vz:Math.sin(a)*h+vz,size:size*R(.6,1.4),grav,grow})}}
const marks=Array.from({length:10},()=>{const m=new THREE.Mesh(new THREE.CircleGeometry(1,16),new THREE.MeshBasicMaterial({color:0x2a1608,transparent:true,opacity:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-8,polygonOffsetUnits:-8}));m.rotation.x=-Math.PI/2;m.visible=false;root.add(m);return m});let mi=0;
/* 軌跡線：面向鏡頭的漸細緞帶 */
const N=90,geo=new THREE.BufferGeometry(),pos=new Float32Array(N*6),col=new Float32Array(N*6),idx=[];
for(let i=0;i<N-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
geo.setIndex(idx);geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));
const ribbon=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.75,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));ribbon.frustumCulled=false;root.add(ribbon);
const hist=[],prev=new THREE.Vector3(),vel=new THREE.Vector3(),v=new THREE.Vector3(),side=new THREE.Vector3(),axis=new THREE.Vector3(),eye=new THREE.Vector3();
let last=performance.now(),had=false,roll=0;
function contact(p,hard,o){const wet=rainK()>.15||(G.rain||0)>.15,r=Math.hypot(p.x,p.z),dirt=r<27*FIELD_K&&Math.abs(p.x)+Math.abs(p.z+H)>H-1.5,k=clamp(hard/12,.2,1);
 if(wet)emit(p,Math.round(8+16*k),0xd5e8ff,.16,3+4*k,1.6+2*k,o.x*.12,o.z*.12,.5,12,0);
 else if(dirt){emit(p,Math.round(6+12*k),0x9a5c32,.14,2+4*k,1+2*k,o.x*.16,o.z*.16,.55,11,0);emit(p,Math.round(3+5*k),0xc89a6e,.55,.8,.8,o.x*.08,o.z*.08,.8,.4,1.8)}
 else emit(p,Math.round(5+14*k),0x5f9e3c,.11,1.8+3.5*k,.8+1.8*k,o.x*.2,o.z*.2,.5,10,0);
 if(k>.35){const m=marks[mi=(mi+1)%marks.length];m.position.set(p.x,.06,p.z);m.scale.setScalar(.18+k*.22);m.material.opacity=dirt?.45:.28;m.visible=true}}
function frame(now){
 requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000);last=now;if(!dt)return;
 const live=G.mode==='play'&&typeof PL!=='undefined'&&PL&&(PL.state==='flight'||PL.state==='hrdone'),p=ballMesh.position,seen=ballMesh.visible&&G.mode==='play';
 if(seen&&had&&p.distanceTo(prev)<8*Math.max(1,dt*60)){
  v.copy(p).sub(prev).divideScalar(dt);const sp=v.length();
  if(sp>.05){const hs=Math.hypot(v.x,v.z);
   if(p.y<.6&&vel.y<-1.6&&v.y>-.4)contact(p,-vel.y+hs*.25,v);
   if(p.y>.4&&Math.hypot(p.x,p.z)>40&&vel.x*v.x+vel.z*v.z<-20)emit(p,18,0xf0e6c8,.15,3,3,v.x*.1,v.z*.1,.55,10,0);
   if(p.y<.3&&hs>4&&(roll-=dt)<=0){roll=.045;emit(p,1,(rainK()>.15?0xd5e8ff:Math.hypot(p.x,p.z)<27*FIELD_K?0xc89a6e:0x86b060),.3,.6,.3,0,0,.45,.5,1.4)}
   if(hs>.3){axis.set(v.z,0,-v.x).normalize();if(p.y>.4)axis.negate();ballMesh.userData.spin=Math.min(30,p.y>.4?22:hs/BALL_R);ballMesh.userData.axis=(ballMesh.userData.axis||new THREE.Vector3()).copy(axis)}}
  vel.copy(v);
 }else{vel.set(0,0,0);hist.length=0}
 if(seen&&ballMesh.userData.axis&&vel.lengthSq()>1)ballMesh.rotateOnWorldAxis(ballMesh.userData.axis,ballMesh.userData.spin*dt);
 had=seen;prev.copy(p);
 if(live&&seen&&p.y>.5)hist.unshift({p:p.clone(),a:0});
 const hr=PL&&PL.plan&&PL.plan.kind==='hr',keep=hr?2.6:.55;
 hist.forEach(h=>h.a+=dt);while(hist.length&&(hist[hist.length-1].a>keep||hist.length>N))hist.pop();
 const n=hist.length;geo.setDrawRange(0,Math.max(0,n-1)*6);ribbon.visible=n>1;
 camera.getWorldPosition(eye);
 for(let i=0;i<n;i++){const q=hist[i].p,o=hist[Math.min(n-1,i+1)].p,b=hist[Math.max(0,i-1)].p,u=hist[i].a/keep,f=Math.pow(1-u,1.5);
  side.copy(b).sub(o).cross(v.copy(eye).sub(q)).normalize().multiplyScalar(clamp(eye.distanceTo(q)*.0028,.03,.45)*(1-u*.7));
  pos.set([q.x+side.x,q.y+side.y,q.z+side.z,q.x-side.x,q.y-side.y,q.z-side.z],i*6);
  const c=hr?[f,f*(.82-u*.45),f*(.4-u*.35)]:[f*.8,f*.9,f];col.set([...c,...c].map(x=>Math.max(0,x)),i*6)}
 geo.attributes.position.needsUpdate=geo.attributes.color.needsUpdate=true;
 pool.forEach(q=>{if(q.life<=0)return;q.life-=dt;if(q.life<=0){q.s.visible=false;return}q.vy-=q.grav*dt;const s=q.s.position;s.x+=q.vx*dt;s.y=Math.max(.05,s.y+q.vy*dt);s.z+=q.vz*dt;const u=q.life/q.max;q.s.scale.setScalar(q.size*(1+(1-u)*q.grow));q.s.material.opacity=Math.min(1,u*1.6)*(q.grow?.45:.95)});
 marks.forEach(m=>{if(!m.visible)return;m.material.opacity-=dt*.05;if(m.material.opacity<=0)m.visible=false});
}
requestAnimationFrame(frame);
})();
