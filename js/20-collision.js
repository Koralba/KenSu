/* 壘上攻防碰撞：接戰結果接近（含滑壘）時，可能擦撞、互撞倒地或激烈衝撞；依激烈程度決定動作、畫面與受傷機率。不更改安全／出局判定 */
(function(){
const R=(a,b)=>a+Math.random()*(b-a),say1=a=>a[Math.random()*a.length|0];
const el=document.createElement('div');el.style.cssText='position:fixed;left:50%;top:24%;transform:translateX(-50%);z-index:43;pointer-events:none;opacity:0;font:900 28px/1.4 system-ui;color:#fff;padding:4px 26px;white-space:nowrap;border-block:2px solid #ffd27a;background:linear-gradient(90deg,#0000,#8e1f14e6 20%,#8e1f14e6 80%,#0000);text-shadow:0 2px 4px #000';document.body.appendChild(el);
const basePt=b=>b>=1&&b<=3?BASES[b]:{x:0,z:0};
const ok=()=>G.mode==='play'&&!G.over&&!window.__ff&&!(typeof vsOn==='function'&&vsOn())&&typeof PL!=='undefined'&&PL&&!PL.colBase;
function near(b){const p=basePt(b);let best=null,d=2.6;for(const f of Object.values(E.F)){if(!f||!f.rig||f.pos==='P'&&b!==4)continue;const k=Math.hypot(f.x-p.x,f.z-p.z);if(k<d){d=k;best=f}}return best}
function collide(r,f,b,force){
 const spd=r.pl.spd||55,home=b>=4,slid=!!(r.sliding||r.slideHF);
 if(!force&&Math.random()>(home?.5:slid?.3:.16)+Math.max(0,spd-65)*.004)return;
 PL.colBase=true;
 const s=Math.random()+(spd-60)*.005+(home?.18:0)+(rainK()>.15?.08:0),lv=force||(s<.6?1:s<.98?2:3);
 const p=runnerXZ(r,{x:0,z:0}),dur=[1.1,2,3.4][lv-1];
 r.rig.run=0;r.rig.anim={name:['cl_stagger','cl_trip','cl_fall'][lv-1],t:0,dur,opt:{cx:1}};
 f.rig.run=0;f.rig.anim={name:lv===1?'cl_stagger':'cl_fall',t:0,dur,opt:{cx:1}};
 if(lv>1){f.v=0;f.tx=f.x;f.tz=f.z;f.wait=Math.max(f.wait||0,dur*.6)}
 if(r.state==='out')r.fadeT=-dur;
 for(let i=0;i<lv*2;i++)dirtPuff(p.x+R(-.6,.6),p.z+R(-.6,.6),.8+lv*.4);
 flowSfx('wall');crowdCheer(.3*lv);CAMC.shake=Math.max(CAMC.shake||0,.07*lv);
 if(window.dramaCollision)dramaCollision(r,f,lv,p);
 if(lv===3&&G.ts===1&&!matchMedia('(prefers-reduced-motion:reduce)').matches){G.ts=.45;setTimeout(()=>{if(G.ts===.45)G.ts=1},900)}
 el.textContent=[home?'本壘擦撞':'壘上擦撞',home?'本壘衝撞！':'兩人撞成一團！','激烈衝撞！'][lv-1];
 el.animate&&el.animate([{opacity:0},{opacity:1,offset:.1},{opacity:1,offset:.8},{opacity:0}],{duration:900+lv*500});
 const rn=r.pl.name,fn=f.pl.name,where=home?'本壘':['一','二','三'][b-1]+'壘';
 say(lv===1?say1([`${rn}和${fn}在${where}擦撞，兩人踉蹌了一下`,`${where}攻防很貼身，${fn}被${rn}帶到腳步`]):lv===2?say1([`<em>${rn}在${where}和${fn}撞成一團！</em>兩人拍拍身上的紅土`,`<em>${rn}${slid?'滑進':'衝進'}${where}，把${fn}絆倒了！</em>`]):`<em>${where}激烈衝撞！${rn}和${fn}都倒在地上</em>，全場屏息…`);
 if(!G.evt||lv<2)return;
 const k=(lv===3?.16:.02)*(G.evt===2?1.8:1);
 const hurtF=!f.pl.out&&f.pos!=='P'&&Math.random()<k*durMul(f.pl),hurtR=!r.pl.out&&!r.pl.isPitcherBat&&Math.random()<k*durMul(r.pl);
 if(hurtR){queueInj({type:'run',side:G.half,pl:r.pl,r,why:say1(['衝撞時肩膀著地，手臂抬不起來','滑壘碰撞後腳踝扭傷','撞擊後膝蓋疼痛，無法站穩'])});r.rig.anim={name:'down',t:0,dur:1,opt:{hold:true}};say(`<em>${rn}沒有爬起來，防護員進場！</em>`)}
 if(hurtF){queueInj({type:'field',side:1-G.half,pl:f.pl,pos:f.pos,why:say1(['與跑者衝撞後手腕挫傷','碰撞中小腿被釘鞋劃傷','撞擊後頭暈，需要檢查'])});f.rig.anim={name:'down',t:0,dur:1,opt:{hold:true}};say(`<em>${fn}倒地不起，防護員進場！</em>`)}
}
window.baseCollision=collide;
/* v1.19.0：真的有攻防才會撞——球已在守壘者手上，或傳向這個壘、.6 秒內就到；球還在別處時守備員不會擋在跑道上被撞 */
const contest=(f,b)=>!!f&&(f.hasBall||(PL.state==='thrown'&&PL.thr&&PL.thr.b===b%4&&PL.thr.dur-PL.thr.t<.6&&!(PL.thr.delay>0)));
const arrive=window.runnerArrive;
window.runnerArrive=function(r){
 const b=r.to,live=ok()&&!r.trot&&r.dir>0&&(PL.state==='thrown'||r.sliding),f=live?near(b):null,slid=r.sliding,cont=contest(f,b),res=arrive.apply(this,arguments);
 try{if(f&&ok()&&(r.state==='on'||r.state==='home')&&r.goal<=b&&cont){const cur=r.sliding;r.sliding=slid;collide(r,f,b);r.sliding=cur}}catch(e){console.error('[col]',e)}
 return res};
const out=window.putOut;
window.putOut=function(r,how){
 let f=null,b=r.to,was=r.state,slid=r.sliding;
 try{if(ok()&&was==='run'){const p=runnerXZ(r,{x:0,z:0}),q=basePt(b),n=near(b);if(n&&Math.hypot(p.x-q.x,p.z-q.z)<3.5&&(how==='tag'||slid))f=n}}catch(e){}
 const res=out.apply(this,arguments);
 try{if(f&&r.state==='out'&&G.outs<3){const cur=r.sliding;r.sliding=slid;collide(r,f,b);r.sliding=cur}}catch(e){console.error('[col]',e)}
 return res};
})();
