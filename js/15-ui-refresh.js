(function(){
/* 1 主畫面：程式繪製的夜間球場 */
const T=document.getElementById('title'),cv=document.createElement('canvas');cv.id='titleBg';T.prepend(cv);
function paint(){
 const W=innerWidth,H=innerHeight,d=Math.min(devicePixelRatio||1,2);cv.width=W*d;cv.height=H*d;const g=cv.getContext('2d');g.scale(d,d);
 let s=7;const R=()=>(s=s*16807%2147483647)/2147483647;
 const lin=(y0,y1,...c)=>{const q=g.createLinearGradient(0,y0,0,y1);c.forEach((v,i)=>q.addColorStop(i/(c.length-1),v));return q};
 const glow=(x,y,r,c)=>{const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,c);q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2)};
 const poly=(p,c)=>{g.beginPath();p.forEach((v,i)=>i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));g.closePath();g.fillStyle=c;g.fill()};
 const hz=H*.43,hx=W/2,hy=H*1.02;
 g.fillStyle=lin(0,hz,'#030712','#0b1a36','#34456b');g.fillRect(0,0,W,hz);
 for(let i=0;i<220;i++){g.fillStyle=`rgba(255,255,255,${R()*.6})`;g.fillRect(R()*W,R()*hz*.6,1,1)}
 const top=x=>H*.22+Math.pow((x-hx)/(W/2),2)*-H*.05, bot=H*.47;
 g.beginPath();g.moveTo(0,bot);for(let x=0;x<=W;x+=20)g.lineTo(x,top(x));g.lineTo(W,bot);g.fillStyle=lin(H*.17,bot,'#121a2b','#27314a');g.fill();
 const col=['#e9e4d8','#f2a33a','#c8463c','#3f72c9','#e8c93c','#8b93a8','#5a617a'];
 for(let i=0;i<W*H/110;i++){const x=R()*W,y=top(x)+8+R()*(bot-top(x)-8);g.globalAlpha=.25+R()*.55;g.fillStyle=col[R()*col.length|0];g.fillRect(x,y,2,2.4)}g.globalAlpha=1;
 [.3,.64].forEach(k=>{g.strokeStyle='#0a0f1c';g.lineWidth=H*.012;g.beginPath();for(let x=0;x<=W;x+=20)g.lineTo(x,top(x)+(bot-top(x))*k);g.stroke()});
 [[.07,.09],[.27,.05],[.73,.05],[.93,.09]].forEach(([u,v])=>{const x=W*u,y=H*v,w=Math.max(46,W*.06);
  g.fillStyle='#141d30';g.fillRect(x-3,y,6,H*.3);g.fillRect(x-w/2-4,y-18,w+8,34);
  for(let r=0;r<3;r++)for(let c=0;c<6;c++){g.fillStyle='#fffbe9';g.beginPath();g.arc(x-w/2+c*w/5,y-10+r*10,2.6,0,7);g.fill()}
  g.globalCompositeOperation='lighter';glow(x,y,H*.2,'rgba(190,215,255,.4)');glow(x,y,w*.7,'rgba(255,250,225,.55)');
  poly([[x-w/2,y],[x+w/2,y],[hx+(x-hx)*.2+W*.12,H],[hx+(x-hx)*.2-W*.12,H]],'rgba(150,185,255,.025)');g.globalCompositeOperation='source-over'});
 g.fillStyle=lin(hz,H,'#1d5a2c','#2f7d39','#1b5128');g.fillRect(0,bot,W,H-bot);
 for(let i=-12;i<12;i+=2)poly([[hx,hy],[hx+i*W*.11,bot],[hx+(i+1)*W*.11,bot]],'rgba(190,240,140,.075)');
 g.fillStyle='#0d2b22';g.fillRect(0,bot-H*.028,W,H*.045);g.fillStyle='#e8c34a';g.fillRect(0,bot-H*.03,W,2);
 /* v1.6.99 看板：依寬度決定數量（窄螢幕不再疊字），分格＋菱形分隔 */
 { const n=Math.max(2,Math.floor(W/190)),fs=Math.min(H*.019,W/n*.11);g.fillStyle='rgba(242,226,184,.62)';g.font=`900 ${fs}px sans-serif`;g.textAlign='center';g.textBaseline='middle';
  for(let i=0;i<n;i++){g.fillText(['中職野球','PLAY BALL','CPBL 2027'][i%3],W*(i+.5)/n,bot-H*.0055);if(i){const x=W*i/n,y=bot-H*.0055;poly([[x-4,y],[x,y-4],[x+4,y],[x,y+4]],'rgba(232,195,74,.55)')}}g.textBaseline='alphabetic';
  g.fillStyle='rgba(232,195,74,.45)';g.fillRect(0,bot+H*.017,W,1);
  for(let x=0;x<W;x+=Math.max(70,W/14)){g.fillStyle='rgba(0,0,0,.28)';g.fillRect(x,bot+H*.019,2,H*.022)} }
 /* 看台手機燈海與燈塔鋼架 */
 g.globalCompositeOperation='lighter';
 for(let i=0;i<W/16;i++){const x=R()*W,y=top(x)+10+R()*(bot-top(x)-30),r=1.5+R()*2.5;glow(x,y,r*2.4,'rgba(255,240,200,.55)')}
 g.globalCompositeOperation='source-over';
 g.strokeStyle='rgba(120,140,180,.35)';g.lineWidth=1;[[.07,.09],[.27,.05],[.73,.05],[.93,.09]].forEach(([u,v])=>{const x=W*u;g.beginPath();for(let y=H*v+22,k=0;y<H*v+H*.2;y+=12,k++){g.moveTo(x-6,y+(k%2?12:0));g.lineTo(x+6,y+(k%2?0:12))}g.stroke()});
 const ell=(x,y,rx,ry,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,7);g.fill()};
 const by=H*.73,u=Math.min(W*.3,H*.55),home=[hx,H*.93],first=[hx+u*.62,by],second=[hx,H*.585],third=[hx-u*.62,by];
 ell(hx,H*.735,u*.95,H*.215,'#9c5a32');
 for(let i=0;i<9000;i++){const a=R()*6.283,r=Math.sqrt(R());g.fillStyle=R()<.5?'rgba(255,215,170,.16)':'rgba(70,30,10,.2)';g.fillRect(hx+Math.cos(a)*r*u*.95,H*.735+Math.sin(a)*r*H*.215,1.6,1.2)}
 poly([[hx,H*.875],[hx+u*.48,by],[hx,H*.625],[hx-u*.48,by]],'#2c7436');
 for(let i=-4;i<4;i+=2)poly([[hx+i*u*.12,by+(4+i)*H*.018-H*.07],[hx+(i+1)*u*.12,by+(5+i)*H*.018-H*.07],[hx+(i+1)*u*.12,by+H*.02],[hx+i*u*.12,by+H*.02]],'rgba(200,240,150,.05)');
 g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=2.5;[-1,1].forEach(k=>{g.beginPath();g.moveTo(...home);g.lineTo(hx+k*(home[1]-bot)*(u*.62)/(home[1]-by),bot);g.stroke()});
 ell(hx,by,u*.12,H*.028,'#a9653a');g.fillStyle='#f4f1e8';g.fillRect(hx-u*.03,by-2,u*.06,4);ell(hx,H*.93,u*.2,H*.045,'#a9653a');
 [first,second,third,home].forEach(([x,y])=>poly([[x-9,y],[x,y-5],[x+9,y],[x,y+5]],'#fff'));
 g.globalCompositeOperation='lighter';glow(hx,H*.68,W*.45,'rgba(255,235,180,.12)');g.globalCompositeOperation='source-over';
 const q=g.createRadialGradient(hx,H*.5,H*.25,hx,H*.5,Math.max(W,H)*.72);q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(1,'rgba(0,3,12,.72)');g.fillStyle=q;g.fillRect(0,0,W,H);
}
paint();addEventListener('resize',paint);

/* 2 陣容：一頁完成，點兩下交換 */
const base=window.renderLineup;let pick=null;
const XY={CF:[50,9],LF:[17,19],RF:[83,19],SS:[34,42],'2B':[66,42],'3B':[19,61],'1B':[81,61],C:[50,89],DH:[84,89]};
window.renderLineup=function(){
 const ti=ED_TAB.v,el=$('lineup');
 if(window.LUX||CFG.side!==ti){el.classList.remove('lu2on');return base()}
 const ed=edEnsure(ti),def=TEAMS[ti?CFG.home:CFG.away],D=CPBL[def.id],pool=edPool(def.id);
 const bench=Object.keys(pool).filter(n=>ed.order.indexOf(n)<0);if(pick&&(pick.team!==ti||!pool[pick.n]))pick=null;
 const sel=n=>pick&&pick.n===n?' sel':'';
 const tabs=[0,1].map(i=>{const d=TEAMS[i?CFG.home:CFG.away];return `<button type="button" class="lu-tab${i===ti?' on':''}" data-t="${i}" style="--c:${d.c1}">${i===(CFG.homeFirst?0:1)?'主隊':'客隊'} ${d.short}${CFG.side===i?' ★':''}</button>`}).join('');
 // v1.16.21 精簡守備圖：棒次＋守位＋姓名；剛變動的球員會閃黃框
const AT={'中外野':['中',50,13],'左外野':['左',17,24],'右外野':['右',83,24],'游擊':['游',33,44],'二壘':['二',67,44],'三壘':['三',17,64],'一壘':['一',83,64],'捕手':['捕',50,89],'指定打擊':['指',83,89]};
const seen=(window.LU_SEEN=window.LU_SEEN||{}),before=seen[ti],now={},moved=[];
const field=ed.order.map((n,i)=>{const lab=POS_LABEL[ed.pos[n]],a=AT[lab]||[lab,50,50];now[n]=(i+1)+'棒・'+lab;const chg=before&&before.now[n]!==now[n];if(chg)moved.push(n+' '+now[n]);return `<button type="button" class="pl9${sel(n)}${chg?' chg':''}" data-n="${n}" data-v="f" style="left:${a[1]}%;top:${a[2]*.89}%"><i><em>${i+1}</em>${a[0]}</i><b>${n}</b></button>`}).join('');
const same=before&&!moved.length,note=same?before.note:!moved.length?'':moved[0]+(moved.length>1?` 等${moved.length}人`:'');seen[ti]={now,note};
const diamond='<svg viewBox="0 0 100 88" preserveAspectRatio="none" aria-hidden="true"><path d="M50 84L2 34Q50 -16 98 34Z" fill="#2f7d43"/><path d="M50 84L26 60Q50 26 74 60Z" fill="#b57345"/><path d="M50 76L34 60L50 44L66 60Z" fill="#3b9251" stroke="#fff" stroke-width=".8"/><path d="M2 34L50 84L98 34" fill="none" stroke="#ffffffb0" stroke-width=".7"/><circle cx="50" cy="61" r="3" fill="#c98a58"/></svg>';
const opt=(v,t,on)=>`<option value="${v}"${on?' selected':''}>${t}</option>`;
 const row=(n,i)=>`<div class="or${sel(n)}" data-n="${n}" data-v="o"><span class="grip" title="拖曳調整">⠿</span><i>${i<0?'板':i+1}</i><button type="button" class="nm">${n===SJH.name&&!SJH.ok?'🔒 ':''}${n}</button>`+
  (i<0?`<select data-q="in" aria-label="${n} 上場">${opt('','換上場…',1)}${ed.order.map((m,j)=>opt(m,`換 ${j+1}棒 ${m}`)).join('')}</select>`:
  `<select data-q="pos" aria-label="${n} 守位">${POS9.map(q=>opt(q,POS_LABEL[q],q===ed.pos[n])).join('')}</select><button type="button" data-q="up" aria-label="${n} 棒次往前"${i?'':' disabled'}>▲</button><button type="button" data-q="dn" aria-label="${n} 棒次往後"${i<8?'':' disabled'}>▼</button><select data-q="out" aria-label="${n} 換人">${opt('','換人',1)}${bench.map(m=>opt(m,m)).join('')}</select>`)+`</div>`;
 const k=pick?ed.order.indexOf(pick.n):-1,btn=(act,val,txt,on)=>`<button type="button" data-act="${act}" data-val="${val}"${on?' class="sel" disabled':''}>${txt}</button>`;
 const line=(t,h)=>`<div class="ln"><label>${t}</label>${h}</div>`;
 const panel=!pick?'<p>打序表每一列可直接<b>改守位、▲▼調棒次、換人</b>；也可按住 <b>⠿</b> 拖到另一位球員上互換。</p>':
  `<div class="who"><b>${pick.n}</b> ${k<0?'板凳':`第 ${k+1} 棒・${POS_LABEL[ed.pos[pick.n]]}`} <span class="lc">${edChips(pool[pick.n],k<0?pool[pick.n].nat:ed.pos[pick.n])}</span>${btn('x','','完成')}</div>`+
  (k<0?line('上場取代',ed.order.map((n,i)=>btn('in',n,`${i+1} ${n} <small>${POS_LABEL[ed.pos[n]]}</small>`)).join('')):
   line('改棒次',ed.order.map((n,i)=>btn('bat',i,i+1+'棒',i===k)).join(''))+line('改守位',POS9.map(q=>btn('pos',q,POS_LABEL[q],q===ed.pos[pick.n])).join(''))+line('換下場',bench.map(n=>btn('out',n,`${n} <small>${pool[n].nat}</small>`)).join('')));
 el.classList.add('lu2on');const oldTop=el.querySelector('.lu2')?.scrollTop||0;
 el.innerHTML=`<div class="lu2"><header>${tabs}<span></span><button type="button" id="luAuto">智慧編排</button><button type="button" id="luReset">還原預設</button></header>
 <div class="sps">${D.sp.map((r,i)=>spCardHtml(r,i,ed.spIdx===i,true)).join('')}</div>
 <div class="act">${panel}</div>
 <main><div class="fld">${diamond}${field}${note?`<span class="mv">最近變動：${note}</span>`:''}</div><div class="ord">${ed.order.map(row).join('')}</div><div class="bch"><h4>板凳</h4>${bench.map(n=>row(n,-1)).join('')}</div></main>
 <footer><button type="button" id="luBack">返回</button><button type="button" id="luDone">開始比賽</button></footer></div>`;
el.querySelector('.lu2').scrollTop=oldTop;      // 改動後停在原位置，不跳回頂端
};
function apply(act,val,n=pick&&pick.n){
 const ed=ED[ED_TAB.v],i=ed.order.indexOf(n);
 if(act==='bat'){const j=+val;[ed.order[i],ed.order[j]]=[ed.order[j],ed.order[i]]}
 else if(act==='pos'){const o=ed.order.find(m=>ed.pos[m]===val);ed.pos[o]=ed.pos[n];ed.pos[n]=val}
 else{const out=act==='out'?n:val,inn=act==='out'?val:n,k=ed.order.indexOf(out);ed.order[k]=inn;ed.pos[inn]=ed.pos[out];delete ed.pos[out];if(pick)pick.n=inn}
 renderLineup();
}
$('lineup').addEventListener('click',e=>{
 if(window.LUX||CFG.side!==ED_TAB.v)return;
 const a=e.target.closest('[data-act]');
 if(a){const act=a.dataset.act,val=a.dataset.val;if(act==='x'){pick=null;return renderLineup()}
  const inn=act==='out'?val:act==='in'?pick.n:'';
  return inn===SJH.name&&!SJH.ok?askSJH(()=>apply(act,val)):apply(act,val)}
 const q=e.target.closest('button[data-q]');if(q){const n=q.closest('[data-n]').dataset.n,i=ED[ED_TAB.v].order.indexOf(n);return apply('bat',i+(q.dataset.q==='up'?-1:1),n)}
 if(e.target.closest('select,.grip'))return;
 const t=e.target.closest('[data-n]');if(!t)return;
 pick=pick&&pick.n===t.dataset.n&&pick.team===ED_TAB.v?null:{n:t.dataset.n,team:ED_TAB.v};renderLineup();
});

/* 2b 打序表直接調整＋拖曳互換 */
const act2=(a,v,n)=>{const inn=a==='out'?v:a==='in'?n:'';inn===SJH.name&&!SJH.ok?askSJH(()=>apply(a,v,n),()=>renderLineup()):apply(a,v,n)};
const mine=()=>!window.LUX&&CFG.side===ED_TAB.v;
$('lineup').addEventListener('change',e=>{const q=e.target.dataset.q;if(q&&mine()&&e.target.value)act2(q,e.target.value,e.target.closest('[data-n]').dataset.n)});
function swap(a,b){const ed=ED[ED_TAB.v],i=ed.order.indexOf(a),j=ed.order.indexOf(b),field=drag.v==='f';
 if(a===b||(i<0&&j<0))return;
 if(i<0)act2('in',b,a);else if(j<0)act2('out',b,a);else if(field)act2('pos',ed.pos[b],a);else act2('bat',j,a)}
let drag=null;
$('lineup').addEventListener('pointerdown',e=>{const h=e.target.closest('.lu2 .grip,.lu2 .pl9');if(!h||!mine())return;const t=h.closest('[data-n]');drag={n:t.dataset.n,v:t.dataset.v,x:e.clientX,y:e.clientY,t}});
addEventListener('pointermove',e=>{if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8){drag.on=1;drag.t.classList.add('drag')}},true);
addEventListener('pointerup',e=>{if(!drag)return;const d=drag,t=document.elementFromPoint(e.clientX,e.clientY)?.closest('.lu2 [data-n]');d.t.classList.remove('drag');if(d.on&&t)swap(d.n,t.dataset.n);drag=null},true);
addEventListener('pointercancel',()=>{drag&&drag.t.classList.remove('drag');drag=null},true);

/* 3 揮棒／投球圖示 */
const stitch=(x,f)=>`<path d="M${x} 20Q${x+f*17} 48 ${x} 76" fill="none" stroke="#c8202c" stroke-width="7" stroke-dasharray="1.8 3.4"/><path d="M${x} 20Q${x+f*17} 48 ${x} 76" fill="none" stroke="#8e1620" stroke-width=".9"/>`;
const ball=(id,tr)=>`<g transform="${tr}"><circle cx="48" cy="48" r="34" fill="url(#${id})" stroke="#6d6a63" stroke-width="1.2"/>${stitch(25,1)}${stitch(71,-1)}</g>`;
const df=`<defs><radialGradient id="rb" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".65" stop-color="#eee8da"/><stop offset="1" stop-color="#a39c8c"/></radialGradient><linearGradient id="rw" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f6d49a"/><stop offset=".5" stop-color="#c4873d"/><stop offset="1" stop-color="#6e3f16"/></linearGradient></defs>`;
const ICON={swing:`<svg viewBox="0 0 96 96">${df}<g transform="rotate(-42 48 48)"><path d="M6 45L36 46C50 43 60 39 72 39H85Q94 39 94 48T85 57H72C60 57 50 53 36 50L6 51Z" fill="url(#rw)" stroke="#3d2109" stroke-width="1.3"/><path d="M40 47Q62 43 90 44M46 51Q66 53 86 52" stroke="#7a481b" stroke-width=".8" fill="none"/><path d="M9 45v6M13 45v6M17 45v6M21 46v5M25 46v5" stroke="#20242c" stroke-width="3"/><rect x="2" y="43" width="5" height="10" rx="2" fill="#6e3f16"/></g>${ball('rb','translate(5 6) scale(.4)')}</svg>`,
pitch:`<svg viewBox="0 0 96 96">${df}<g stroke="#fff" stroke-linecap="round" fill="none"><path d="M4 62Q18 62 30 55" stroke-width="3" opacity=".8"/><path d="M8 76Q27 75 40 66" stroke-width="2.4" opacity=".55"/><path d="M6 48Q13 48 21 45" stroke-width="2" opacity=".4"/></g>${ball('rb','translate(20 2) scale(.82) rotate(-18 48 48)')}</svg>`};
const old=window.setActBtn;
const put=()=>{const b=$('btnAct'),k=b.dataset.k==='swing'?'swing':b.dataset.k==='great'?null:'pitch';if(k)b.querySelector('.ai').innerHTML=ICON[k]};
window.setActBtn=k=>{old(k);put()};put();
})();
