'use strict'
const $=q=>document.querySelector(q), canvas=$('canvas'), c=canvas.getContext('2d'), screenUI=$('#screen'), W=1672,H=941,plate=new Image(),art=new Image()
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x)), rand=(a,b)=>a+(b-a)*Math.random(),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const cfg={zombies:[
 {hp:100,speed:76,damage:9,r:32,h:108,reward:10},
 {hp:70,speed:165,damage:8,r:34,h:104,reward:13},
 {hp:310,speed:50,damage:21,r:57,h:154,reward:26},
 {hp:120,speed:65,damage:11,r:34,h:114,reward:18},
 {hp:2500,speed:46,damage:32,r:78,h:220,reward:100}
]}
let p,base,night,money,kills,waveKills,queue,spawnIn,enemies,traces,particles,acid,floats,power,mode='load',shooting=false,keys=new Set(),aim={x:1000,y:559},time=0,shake,flash,baseFlash,delay,sound=true,ctx,notice,noticeTime,elapsed
const sheet=new Image()
const types=[
 {name:'철갑 돌격대장',skill:'뿔 돌진',hint:'붉은 돌진 경로 옆으로 피하세요',col:'#ff6543'},
 {name:'독버섯 거인',skill:'독성 포자',hint:'초록색 독 웅덩이를 벗어나세요',col:'#b4ff45'},
 {name:'망자의 왕',skill:'망자 소환',hint:'소환된 러너가 기지에 닿기 전에 처치하세요',col:'#d593ff'},
 {name:'폭풍 발전체',skill:'연쇄 낙뢰',hint:'파란 표적을 피해 계속 이동하세요',col:'#48edff'},
 {name:'용암 파괴자',skill:'지진파',hint:'불의 고리가 닿을 때 구르세요',col:'#ffba34'}
]
const weapons=[
 {name:'황혼의 권총',mag:12,delay:.215,reload:1.1,pellets:1,desc:'정밀 단발 사격',col:'#ffcb64'},
 {name:'화염 삼지창',mag:24,delay:.16,reload:1.22,pellets:3,desc:'불꽃 탄환 3발을 동시에 발사',col:'#ff6935'},
 {name:'맹독 발사기',mag:18,delay:.19,reload:1.28,pellets:1,desc:'명중한 곳에서 산성 폭발',col:'#b4ff45'},
 {name:'망령 기관포',mag:48,delay:.083,reload:1.26,pellets:1,desc:'주변 적에게 튕기는 영혼탄',col:'#d593ff'},
 {name:'뇌전 레일건',mag:16,delay:.23,reload:1.07,pellets:1,desc:'직선상의 모든 적을 관통',col:'#48edff'},
 {name:'태양 파괴포',mag:30,delay:.139,reload:1.35,pellets:1,desc:'관통 광선과 태양 폭발',col:'#ffba34'}
]
const waveSize=n=>Math.min(52,13+3*(n-1))+(n%5===0?9:0)
const tierAt=n=>Math.floor((n-1)/5)
const bossOf=n=>(Math.ceil(n/5)-1)%5
const styleOf=t=>t===0?0:1+(t-1)%5
const otherSkill=n=>(bossOf(n)+1+(Math.floor((n-1)/25)-1)%4)%5
const bossName=n=>(n>25?['광란의 ','맹독의 ','불사의 ','폭풍의 ','화산의 '][otherSkill(n)]:'')+types[bossOf(n)].name
const bossHint=n=>n<=25?types[bossOf(n)].hint:types[bossOf(n)].skill+' + '+types[otherSkill(n)].skill+' 교대 사용'
function weapon(t){
 const id=styleOf(t),w=weapons[id]
 const dps=390+(t-1)*210+18*(t-1)**2
 const damage=t===0?32:Math.ceil(dps*(w.delay+w.reload/w.mag)/w.pellets)
 return {...w,id,name:w.name+(t>5?' MK.'+Math.ceil(t/5):''),damage,dps:Math.round(damage*w.pellets/(w.delay+w.reload/w.mag))}
}
let phase,remaining,bossCount,hazards,prize,record=0,gunTier,total
try{record=Number(localStorage.getItem('deadnight.highwave'))||0}catch{}
function saveWave(){
 if(night>record){record=night;try{localStorage.setItem('deadnight.highwave',String(record))}catch{}}
}
function gun(){const w=weapon(gunTier);w.reload*=1-rapid*.1;return w}
function wear(i){gunTier=i;p.ammo=gun().mag;p.reload=0;p.cd=0}
const dawn=new Image(),turretArt=new Image()
let turrets=[],reserve=[],morningEnd=0,rapid=0,boots=0,noise,lit=0
const mounts=[[481,331],[574,371],[720,387],[973,387],[1105,372],[1184,324]]
const buildCost=[100,110,160,210,270,340,390,450,520,600]
const turretColors=['','#68daff','#45eaff','#79ef57','#4c92ff','#ff9533','#ff5350','#de79ff','#5df8ff','#ffb235','#ffdf38']
function setupRun(){
 turrets=mounts.map(([x,y],slot)=>({x,y:y-37,slot,lvl:0,cd:0,flash:0,angle:x<836?Math.PI-.42:.42}))
 reserve=[];rapid=boots=lit=0
}
function newest(slot){return !slot?0:slot+5*Math.floor((bossCount-slot)/5)}
function stash(){reserve[gunTier]={ammo:p.ammo,reload:p.reload,cd:p.cd}}
function switchGun(i){
 if(!['shop','play'].includes(mode))return
 if(i>Math.min(bossCount,5)||i<0){
 if(mode==='play')say('웨이브 '+i*5+' 보스 처치 후 사용 가능',1.15)
 return
 }
 const t=newest(i)
 if(gunTier===t)return
 stash();wear(t)
 if(reserve[t])Object.assign(p,reserve[t])
 p.cd=Math.max(.15,p.cd);p.fire=0
 tone(720,280,.09,.027,'triangle')
 if(mode==='shop')change('shop')
 else drawBelt()
}
function cycleGun(step=1){
 if(!bossCount){say('첫 무기는 웨이브 5 보스가 줍니다',1.3);return}
 const n=Math.min(6,bossCount+1)
 switchGun((gun().id+step+n)%n)
}
function beltHTML(){
 let str=''
 for(let i=0;i<=Math.min(bossCount,5);i++){
 const w=weapon(newest(i))
 str+='<button class="slot '+(gun().id===i?'equipped':'')+'" data-action="slot'+i+'" title="'+w.name+' · '+w.desc+'" aria-label="'+w.name+'" aria-pressed="'+(gun().id===i)+'"><img src="'+(simple?simpleGear[i]:atlas['gun'+i]).url+'"><b>'+(i+1)+'</b></button>'
 }
 return str
}
function drawBelt(){
 if(mode==='play')screenUI.innerHTML='<div class="belt">'+beltHTML()+'</div>'
}
function towerStats(l){
 return {damage:Math.max(1,Math.round(.88*Math.round((10+6*l)*(1+.17*tierAt(night))))),range:325+43*l,interval:l<=6 ? .88-l*.07 : .46-(l-6)*.042}
}
function build(i){
 const t=turrets[i]
 if(mode!=='shop'||!t||t.lvl>=turretLimit()||money<buildCost[t.lvl])return
 money-=buildCost[t.lvl++];t.cd=0
 tone(405,750,.16);tone(880,1190,.19,.025,'triangle',.08)
 change('shop')
}
function guard(dt){
 for(const t of turrets){
 if(!t.lvl)continue
 t.cd-=dt;t.flash-=dt
 const st=towerStats(t.lvl)
 let target=null,d=st.range
 for(let z of enemies){
 if(z.hp<=0)continue
 const v=Math.hypot(z.x-t.x,z.y-z.h*.5-t.y)
 if(v<d){target=z;d=v}
 }
 if(!target)continue
 const ex=target.x,ey=target.y-target.h*.5
 t.angle=Math.atan2(ey-t.y,ex-t.x)
 if(t.cd>0)continue
 t.cd=st.interval;t.flash=.095
 const x=t.x+Math.cos(t.angle)*44,y=t.y+Math.sin(t.angle)*44
 traces.push({x,y,ex,ey,col:turretColors[t.lvl],life:.09,id:1})
 damage(target,st.damage,turretColors[t.lvl])
 turretShot(t)
 }
}
const miniArt=new Image(),fort=new Image(),heads=new Image()
let simple=false,settingsOpen=false,freezeAt=0
const baseNames=['대피소','강철문','방벽 기지','장갑 기지','요새']
const turretLimit=()=>6+base.armor
function selectSkin(minimal){
 simple=minimal
 if(mode==='play')drawBelt()
 if(mode==='shop')screenUI.innerHTML=shop()
 $('main').classList.toggle('simple',simple)
 for(const b of document.querySelectorAll('[data-look]'))b.setAttribute('aria-pressed',String((b.dataset.look==='simple')===simple))
 try{localStorage.setItem('deadnight.skin',simple?'simple':'pixel')}catch{}
}
function setupLooks(){
 const dlg=$('#preferences')
 let previous
 try{previous=localStorage.getItem('deadnight.skin')}catch{}
 selectSkin(previous==='simple')
 for(const b of document.querySelectorAll('[data-look]')){
 const thumb=document.createElement('canvas');thumb.width=554;thumb.height=292
 const g=thumb.getContext('2d'),mini=b.dataset.look==='simple'
 g.drawImage(mini?miniArt:art,mini?330:285,mini?110:155,mini?1010:1100,mini?532:580,0,0,554,292)
 b.querySelector('img').src=thumb.toDataURL()
 b.onclick=()=>selectSkin(mini)
 }
 $('#settings').onclick=()=>{
 if(settingsOpen)return
 freezeAt=performance.now();settingsOpen=true;shooting=false;keys.clear()
 dlg.showModal();dlg.querySelector('[aria-pressed=true]').focus()
 }
 $('#done').onclick=()=>dlg.close()
 dlg.onclose=()=>{
 if(mode==='shop')morningEnd+=performance.now()-freezeAt
 settingsOpen=false;$('#settings').blur()
 }
}
function flatBase(){
 rect(0,0,W,H,'#01012b')
 if(lit){c.save();c.globalAlpha=lit;rect(0,0,W,H,'#83cced');rect(171,91,76,76,'#ffe457');rect(160,102,98,54,'#ffe457');c.restore()}
 if(mode!=='start'&&mode!=='shop'){
 const edge='#090d38'
 for(let [x,y,w,h] of level.collision.rects.slice(3))rect(x,y,w,h,edge)
 rect(0,245,450,5,edge);rect(1207,245,465,5,edge)
 }
 const l=base.armor,steel=['#43597d','#456b8f','#466697','#274a83','#214374'][l]
 rect(455,298,752,93,'#121847');rect(506,385,646,48,'#141f4f')
 rect(715,214,242,181,steel);rect(694,196,284,29,'#627ba0')
 rect(806,310,60,85,'#fff128')
 rect(817,243,38,30,'white');rect(825,273,22,8,'white');rect(832,252,10,12,steel)
 if(l>=1){rect(792,300,88,95,'#b4cce3');rect(802,309,68,86,'#303963');rect(831,312,10,83,'#ffdb34')}
 if(l>=2)for(let x of [454,958]){rect(x,320,251,71,'#476594');rect(x,316,251,13,'#9bb7de')}
 if(l>=3){rect(675,184,322,30,'#71acf1');rect(710,159,53,26,'#5191cf');rect(911,159,53,26,'#5191cf');rect(702,198,268,7,'#20ecff')}
 if(l>=4){for(let x of [636,963]){rect(x,219,74,172,'#3757a1');rect(x-5,205,84,24,'#ffcf39');rect(x+27,239,20,44,'#70f9ff')}rect(694,173,282,12,'#ffcf39')}
 if(baseFlash>0){c.save();c.globalAlpha=baseFlash;rect(455,298,752,93,'#ff1010');c.restore()}
}
const silhouettes=[
 ['.......w..','wwwwwwwwww','wwwaaawwww','www.......','www.......','ggg.......'],
 ['..ww....aaa..','wwwwwwwwwwwww','waaaaaa.aaaaa','wwwwwwwwwwwww','wwaaaaa.aaaaa','wwwwwwwwwwwww','gg..gg.......'],
 ['...aaaaa......','..awwwwwa.....','wwaaaaaaaw..ww','wwaaaaaaawwwaw','wwaaaaaaaw..ww','..wwwwwww.....','..gg...gg.....','..gg..........'],
 ['...a.a.a.......','..awwwwa.......','wwwwwwwwwwwwwww','wwawawwaaaaaaaa','wwwwwwwwwwwwwww','gg..waaw.......','gg..waaw.......','.....ww........'],
 ['...a.a.a...wwwwww','wwwwwwwwwww......','wwwaaaaaaaa.aa.a.','wwwwwwwwwww......','..gg.......wwwwww','..gg.............'],
 ['a............a..','waa...aaa..aaw..','.wwaaawwwaaaww..','wwwwwaaaaawwwwww','wwaaawwwwwaaaaaw','wwwwwaaaaawwwwww','..gg.aawaa.w....','..gg..aaa..wa...']
]
const simpleGear=[]
function makeSilhouettes(){
 for(const [i,shape] of silhouettes.entries()){
 const tex=document.createElement('canvas'),g=tex.getContext('2d')
 tex.width=shape[0].length*6+6;tex.height=shape.length*6+6
 const colors={w:'#fcf9ec',a:weapons[i].col,g:'#98b1d4'}
 for(let edge of [3,0])shape.forEach((row,y)=>[...row].forEach((cell,x)=>{
 if(colors[cell]){g.fillStyle=edge?'#080923':colors[cell];g.fillRect(3+x*6-edge,3+y*6-edge,6+edge*2,6+edge*2)}
 }))
 simpleGear.push({tex,url:tex.toDataURL()})
 }
}
function holdGun(){
 if(p.roll)return
 const idle=mode==='start',a=idle?0:p.angle,s=Math.cos(a)<0?-1:1,id=gun().id,tex=simpleGear[id].tex
 const w=[52,69,69,73,84,79][id],h=w*tex.height/tex.width
 c.save();c.translate(0,-37);c.scale(s,1)
 c.rotate(p.reload?.79:Math.atan2(Math.sin(a),Math.abs(Math.cos(a))))
 const x=19-(p.fire>0?5:0)
 rect(11,-6,19,14,'#f0711a')
 c.drawImage(tex,x,-h*.45,w,h)
 rect(x+3,5,11,10,'#ffbe67')
 if(p.fire>0||idle&&Math.sin(time*3)>.3){
 rect(x+w+2,-7,10,14,gun().col);rect(x+w+8,-3,13,6,'#fffbd7')
 }
 c.restore()
}
function flatShadow(a){
 const hero=a===p,r=Math.round(hero?44:a.r*1.16)
 c.save();c.translate(Math.round(a.x),Math.round(a.y)+2)
 const tint=hero?'#373669':a.k===4?'#422354':'#1d2659'
 rect(-r+8,-10,2*r-16,21,tint);rect(-r,-6,2*r,13,tint)
 rect(-r+5,-6,2*r-10,12,'#05041b');rect(-r+14,-8,2*r-28,16,'#05041b')
 if(hero)rect(-18,8,36,3,'#e88a3d')
 c.restore()
}
function eliteAura(z,flat){
 const pulse=.5+.5*Math.sin(time*5+z.step*.1)
 c.save();c.translate(Math.round(z.x),Math.round(z.y))
 c.shadowColor='#00ff67';c.shadowBlur=15+pulse*13
 if(flat){
 const u=Math.max(5,Math.round(z.h*.076))
 rect(-4*u-4,-10*u-4,8*u+8,4*u+8,'#59ff7f')
 rect(-3*u-4,-6*u,6*u+8,4*u+4,'#24ff70')
 rect(-2*u-3,-3*u,4*u+6,3*u+2,'#1ef477')
 }else{
 const tex=atlas[z.k===2?'tank':z.k===1?'runner':'normal'].tex,w=tex.width*z.h/tex.height
 c.scale(-z.side,1)
 c.drawImage(tex,-w/2-4,-z.h-6,w+8,z.h+8)
 c.shadowBlur=0;c.filter='brightness(0) saturate(100%) invert(78%) sepia(84%) saturate(1600%) hue-rotate(72deg)'
 c.drawImage(tex,-w/2-3,-z.h-6,w+6,z.h+8)
 }
 c.restore()
}
function healthScale(n){
 const age=n-1,t=tierAt(n)
 return 1+.095*age+1.05*t+.171*t*t+.0045*age*age
}

function flatActor(a){
 const me=a===p,boss=a.k===4,h=me?84:Math.round(a.h*.76),u=Math.max(5,Math.round(h/10))
 const col=me?'#ff8b18':boss?types[a.id].col:['#a0e43c','#d6ef45','#87d632','#28ed98'][a.k]
 const gait=me?(p.moving?p.step:0):a.step,step=Math.round(Math.sin(gait)*u*.62)
 c.save();c.translate(Math.round(a.x),Math.round(a.y))
 if(me&&p.roll){c.translate(0,-5*u);c.rotate(Math.PI*2*p.roll/.29);c.translate(0,5*u)}
 if(a.hit>0||me&&flash>0)c.globalAlpha=.58
 rect(-2*u,-3*u,1.5*u,3*u+Math.min(0,step),col);rect(.5*u,-3*u,1.5*u,3*u-Math.max(0,step),col)
 rect(-3*u,-6*u,6*u,4*u,me?col:'#0c592a')
 rect(-4*u,-10*u,8*u,me?8*u:6*u,col)
 for(let i of [-2.25,.75])rect(i*u,-8*u,1.48*u,1.6*u,'#01012b')
 if(a.k===1)rect(-4*u,-10*u,8*u,u,'#f2602c')
 if(a.k===2)rect(-4*u,-5*u,8*u,1.5*u,'#437424')
 if(a.k===3)rect(-1.5*u,-5.5*u,3*u,.8*u,'#02472b')
 if(boss){
 const k=a.id,ink='#fbf4c6'
 if(k===0||k===2||k===4)for(let i of (k===2?[-3,0,3]:[-3,3]))rect((i-.65)*u,-12*u,1.3*u,2*u,k===2?'#ffcc28':ink)
 if(k===1)for(let i of [-2,1])rect(i*u,-11*u,2*u,2*u,'#3c902a')
 if(k===3){rect(-5*u,-10*u,u,5*u,ink);rect(4*u,-10*u,u,5*u,ink)}
 rect(-4*u,-4*u,8*u,1.2*u,col)
 }
 if(!me&&a.hp<a.max&&!boss){rect(-4*u,-12*u,8*u,u,'#29254d');rect(-4*u,-12*u,8*u*a.hp/a.max,u,'#f54253')}
 if(me)holdGun()
 c.restore()
}
function flatHud(){
 for(const [y,row] of ['0110110','1111111','1111111','0111110','0011100','0001000'].entries())for(let j=0;j<7;j++)if(row[j]==='1')rect(31+j*8,26+y*8,8,8,'#ff3942')
 rect(102,42,214,15,'#402346');rect(102,42,214*p.hp/100,15,'#ff3942')
 if(mode!=='shop')pixel('WAVE '+night,836,22,6,'#fff',true,1)
 rect(712,134,248,12,'#103067');rect(712,134,248*base.hp/base.max,12,'#01e9ff')
 if(mode==='start'){title();label('최고 웨이브 '+record,836,93,22,'#ffda83');return}
 if(mode==='shop'||mode==='lose'||mode==='pause')return
 pixel(money+' G',1240,28,4,'#ffce28',true,1)
 if(phase==='boss'||phase==='warning')drawWave()
 else label('남은 좀비  '+(enemies.length+queue.length),31,110,22,'#eef3ff','left')
 pixel(p.ammo+'/'+gun().mag,1515,864,4,'#ffffff',true,1)
 if(p.reload)label('장전 중',p.x,p.y-125,22)
 if(p.cool>0)rect(p.x-30,p.y+10,60*(1-p.cool/1.85),6,'#29c3ff')
 if(noticeTime>0)label(notice,836,775,25,'#ffde73')
 if(mode==='play')cross(aim.x,aim.y)
}
function fortress(){
 if(!base.armor)return
 c.save()
 const walls='M447 285 L491 281 530 348 587 365 629 366 630 442 583 447 500 420 450 379Z M668 383 L774 382 774 449 668 449Z M930 383 L1036 383 1036 451 930 451Z M1069 366 L1112 365 1170 340 1181 284 1225 283 1225 374 1172 414 1092 448 1070 444Z'
 let parts=['','M752 249 L976 249 976 376 752 376Z',walls,'M492 239 L631 176 658 138 699 150 744 150 748 141 980 141 1011 185 1050 161 1065 199 1192 244 1192 281 1099 254 623 254 492 286Z','M447 285 L492 269 492 251 1191 251 1191 276 1225 285 1225 324 1187 353 1119 371 524 371 447 324Z']
 let path=new Path2D()
 for(let n=1;n<=base.armor;n++)path.addPath(new Path2D(parts[n]))
 c.clip(path)
 if(lit>.02)c.filter='brightness('+(1+lit*.45)+') saturate(.95)'
 c.drawImage(fort,0,0,W,H)
 c.filter='none'
 if(lit)rect(440,136,790,320,'rgba(255,188,95,'+lit*.17+')')
 c.restore()
}
function turretAtlas(){
 const boxes=[[21,109,405,339],[438,110,807,340],[844,110,1242,341],[15,477,415,747],[438,487,814,750],[838,460,1247,779],[19,898,414,1160],[433,862,815,1191],[839,844,1244,1203]]
 boxes.forEach(([x,y,r,d],i)=>{
 const tex=document.createElement('canvas'),g=tex.getContext('2d')
 tex.width=r-x;tex.height=d-y
 g.drawImage(heads,-x,-y)
 const data=g.getImageData(0,0,tex.width,tex.height),b=data.data
 for(let j=0;j<b.length;j+=4){
 if(b[j]>135&&b[j+2]>128&&b[j+1]<62&&b[j]>b[j+2]*.81)b[j+3]=0
 }
 g.putImageData(data,0,0);atlas['level'+(i+2)]={tex}
 })
}
function flatTower(l,col){
 rect(-23,24,46,11,'#3477ec');rect(-7,0,14,25,'#6881c7')
 if(l>4)rect(-22,21,44,5,col)
}
function flatHead(l,col){
 rect(-15,-15,30,30,'white')
 if(l>=2)rect(-12,-9,12,18,col)
 const barrels=l<3?1:l<6?2:3
 for(let j=0;j<barrels;j++)rect(12,(j-(barrels-1)/2)*11-4,28+2*l,8,l>=7?col:'#fff')
 if(l>=4)rect(-10,-21,20,6,col)
 if(l>=8)rect(-24,-11,9,22,col)
 if(l===10)for(let i of [-1,1])rect(-22,i*21-5,11,10,'#ffe634')
}
function drawTowers(){
 for(const t of turrets){
 const l=t.lvl
 if(!l){
 if(mode==='shop'){rect(t.x-14,t.y-10,28,28,'#0a1436c9');label(String(t.slot+1),t.x,t.y+5,20,'#c3d6ed')}
 continue
 }
 const col=turretColors[l],side=Math.cos(t.angle)<0?-1:1
 c.save();c.translate(t.x,t.y)
 if(simple)flatTower(l,col)
 else{shadow(0,34,30);sprite('foot',-28,7,56,33)}
 c.save();c.scale(side,1)
 c.rotate(Math.atan2(Math.sin(t.angle),Math.abs(Math.cos(t.angle)))-(l===1&&!simple?.29:0))
 if(simple)flatHead(l,col)
 else if(l===1)sprite('head',-19,-19,70,40)
 else{
 const tex=atlas['level'+l].tex,w=66+l*2.6,h=w*tex.height/tex.width
 if(l>=7){c.shadowColor=col;c.shadowBlur=8}
 c.drawImage(tex,-w*.35,-h*(l===10?.55:.5),w,h)
 }
 if(t.flash>0){const x=l===1?46:43+l*1.6,y=l===1&&!simple?14:0;if(!simple)glow(x,y,39,'100,225,255',.92);rect(x,y-4,12,8,'#fff')}
 c.restore()
 if(!simple){rect(-28,39,56,8,'#0a102a');rect(-26,41,52*l/10,4,col)}
 if(mode==='shop')label(String(t.slot+1),0,-48,22,col)
 c.restore()
 }
}
// All music and effects use the same output chain. Nothing plays before user input.
let master,musicBus,effectBus,turretBus,tracks={},currentTrack='',audioReady
const levels={music:48,effects:74,turret:42}
function setupMixer(){
 for(let key of Object.keys(levels)){
 const slider=$('#'+key+'Level')
 try{const raw=localStorage.getItem('deadnight.mix.'+key);if(raw!==null)levels[key]=clamp(Number(raw)||0,0,100)}catch{}
 slider.value=levels[key]
 slider.oninput=()=>{
 levels[key]=Number(slider.value)
 try{localStorage.setItem('deadnight.mix.'+key,slider.value)}catch{}
 syncMix()
 }
 }
}
function approach(node,value,seconds=.025){
 const t=ctx.currentTime,g=node.gain
 g.cancelScheduledValues(t);g.setTargetAtTime(value,t,seconds)
}
function syncMix(){
 if(!master)return
 approach(master,sound&&!document.hidden?.9:0)
 approach(musicBus,levels.music*.007)
 approach(effectBus,levels.effects*.01)
 approach(turretBus,levels.turret*.01)
}
function bus(out){
 const g=ctx.createGain();g.connect(out);return g
}
function audioOn(){
 if(!ctx&&window.AudioContext){
 ctx=new AudioContext()
 const limiter=ctx.createDynamicsCompressor()
 limiter.threshold.value=-11;limiter.ratio.value=5;limiter.knee.value=7;limiter.attack.value=.003;limiter.release.value=.19
 limiter.connect(ctx.destination)
 master=bus(limiter);musicBus=bus(master);effectBus=bus(master);turretBus=bus(master)
 noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.55),ctx.sampleRate)
 const samples=noise.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
 syncMix()
 audioReady=Promise.all(['night','morning'].map(async key=>{
 const response=await fetch('assets/'+key+'.ogg')
 if(!response.ok)throw new Error(key+' '+response.status)
 const buffer=await ctx.decodeAudioData(await response.arrayBuffer())
 const gain=bus(musicBus);gain.gain.value=0
 tracks[key]={gain,buffer}
 syncScore()
 })).catch(err=>console.error('Music',err))
 }
 if(ctx?.state==='suspended')ctx.resume()
}
function syncScore(){
 if(!ctx)return
 const target=mode==='play'?'night':mode==='shop'||mode==='clear'?'morning':''
 for(let [key,track] of Object.entries(tracks)){
 if(key===target){
 if(!track.source){
 const s=ctx.createBufferSource();s.buffer=track.buffer;s.loop=true;s.connect(track.gain)
 s.start();track.source=s
 }
 approach(track.gain,1,.24)
 }else if(track.source){
 const old=track.source
 approach(track.gain,0,.13)
 old.stop(ctx.currentTime+.68);track.source=null
 // Give each new loop a fresh gain so an immediate restart won't revive the old tail.
 const tail=track.gain;old.onended=()=>tail.disconnect()
 track.gain=bus(musicBus);track.gain.gain.value=0
 }
 }
 currentTrack=target
}
function grit(at,len,peak,hz,end,filter='lowpass',output=effectBus){
 const t=ctx.currentTime+at,src=ctx.createBufferSource(),cut=ctx.createBiquadFilter(),amp=ctx.createGain()
 src.buffer=noise;cut.type=filter;cut.frequency.setValueAtTime(hz,t);cut.frequency.exponentialRampToValueAtTime(end,t+len*.84)
 amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(peak,t+.002)
 amp.gain.exponentialRampToValueAtTime(.0001,t+len)
 src.connect(cut).connect(amp).connect(output);src.start(t,Math.random()*.055);src.stop(t+len)
}
function gunshot(id){
 if(!ctx||!sound)return
 switch(id){
 case 0: // pistol: crack, body and slide
 grit(0,.175,.51,8500,300);tone(212,51,.15,.23,'triangle')
 grit(.067,.036,.18,4200,1600,'bandpass');break
 case 1: // three closely spaced fiery pops
 for(let i=0;i<3;i++){grit(.031*i,.25,.35,3980,200);tone(160+40*i,46,.19,.14,'triangle',.031*i)}
 grit(.078,.33,.2,1900,380,'bandpass');break
 case 2: // liquid launcher
 tone(312,54,.24,.255,'sine');tone(117,546,.137,.127,'triangle',.04)
 tone(218,826,.084,.072,'sine',.14);grit(.03,.29,.22,520,3200,'bandpass');break
 case 3: // fast, hollow spectral rounds
 tone(935,185,.084,.075,'square');tone(445,112,.128,.16,'triangle')
 grit(0,.084,.28,6500,730);tone(1000,490,.071,.035,'sine',.045);break
 case 4: // rail snap, electrical decay
 grit(0,.107,.39,10200,1800,'highpass');tone(2120,164,.305,.105,'sawtooth')
 tone(880,80,.355,.14,'triangle');tone(1280,290,.16,.044,'sine',.115);break
 case 5: // deep solar impact
 grit(0,.44,.41,5900,140);tone(220,38,.41,.23,'sine')
 tone(620,84,.33,.108,'sawtooth');tone(994,165,.36,.059,'triangle',.032)
 tone(94,37,.28,.13,'sine',.085);break
 }
}
function turretShot(t){
 if(!ctx||!sound)return
 const pan=ctx.createStereoPanner(),hz=1170+t.lvl*79
 pan.pan.value=(t.x-W/2)/600;pan.connect(turretBus)
 tone(hz,325,.102,.076,'triangle',0,pan)
 tone(360,119,.065,.075,'square',.023,pan)
 grit(.006,.106,.215,5900,1800,'bandpass',pan)
 setTimeout(()=>pan.disconnect(),350)
}
function heal(){
 p.hp=100;base.hp=base.max;flash=baseFlash=shake=0
 p.inv=p.roll=p.cool=p.fire=p.reload=0;p.moving=false;p.ammo=gun().mag;reserve=[]
 for(const t of turrets)t.flash=0
}
function enterDay(){
 morningEnd=performance.now()+60000
 change('shop')
}
function dayTick(now){
 if(mode!=='shop')return
 const left=Math.ceil((morningEnd-now)/1000)
 if(left<=0){action('next');if(document.hidden||!document.hasFocus())pause();return}
 const display=$('#timer')
 if(display)display.textContent=left===60?'01:00':'00:'+String(left).padStart(2,'0')
}
function daylight(){
 if(lit>0){
 c.save();c.globalAlpha=lit;c.drawImage(dawn,0,0,W,H)
 c.globalAlpha=lit*.53
 glow(140,0,810,'255,225,137',.69+.11*Math.sin(time*.8))
 for(let i=0;i<30;i++){
 const x=(i*123+time*14)%1070,y=535-((i*71+time*(9+i%7))%530)
 c.globalAlpha=lit*(.33+.28*Math.sin(time*2+i));rect(x,y,4,4,'#fffacf')
 }
 c.restore()
 }
}

function reset(){
 setupRun()
 p={x:820,y:623,hp:100,roll:0,inv:0,cool:0,step:0,moving:false,angle:0,dx:0,dy:0,fire:0}
 base={hp:300,max:300,armor:0};kills=waveKills=power=money=shake=flash=baseFlash=noticeTime=elapsed=0
 night=1;bossCount=0;hazards=[];phase='start';prize=false;wear(0);queue=[];enemies=[];particles=[];traces=[];acid=[];floats=[]
}
function tone(start,end,duration,volume=.03,type='square',after=0,output=effectBus){
 if(!ctx||!sound)return
 let t=ctx.currentTime+after,o=ctx.createOscillator(),g=ctx.createGain()
 o.type=type;o.frequency.setValueAtTime(start,t);o.frequency.exponentialRampToValueAtTime(end,t+duration)
 g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration)
 o.connect(g).connect(output);o.start(t);o.stop(t+duration+.01)
}
function chime(win){(win?[330,415,494,660]:[220,175,130,80]).forEach((v,i)=>tone(v,v,.36,.04,'triangle',i*.115))}
function toggleSound(){sound=!sound;audioOn();syncMix();soundIcon();tone(550,740,.12)}
function soundIcon(){$('#audio').innerHTML='<svg viewBox="0 0 24 24"><path d="M2 9h4l6-6v18l-6-6H2z"/><path stroke="currentColor" fill="none" stroke-width="2.4" d="'+(sound?'M15 8Q19 12 15 16M18 4Q26 12 18 20':'M15 8L23 16M23 8L15 16')+'"/></svg>'}
function fullscreen(){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>{})}
const controls='<div class="keys"><span><kbd>WASD</kbd> 이동</span><span><kbd>마우스</kbd> 조준 · 꾹 눌러 사격</span><span><kbd>Q</kbd> 총 교체</span><span><kbd>R</kbd> 장전</span><span><kbd>SPACE</kbd> 구르기</span><span><kbd>ESC</kbd> 일시 정지</span></div>'
function btn(id,text,style='gold'){return '<button data-action="'+id+'" class="'+style+'">'+text+'</button>'}
function change(s){
 mode=s;syncScore();keys.clear();shooting=false;canvas.style.cursor=s==='play'?'none':'default'
 screenUI.className=['play','start','clear','shop'].includes(s)?'':'shade'
 $('#pause').hidden=s!=='play'
 let html='',stats='도달 웨이브 '+night+'　·　보스 '+bossCount+'마리　·　총 '+kills+'킬'
 // 게임 안 닉네임 대신 한 판이 끝나면 오락실 별명 카드로 기록을 남긴다.
 if(s==='start')html='<div class="start"><a class="rank-link" href="../../rank.html?game=dead-night">🏆 오락실 랭킹 보기</a>'+btn('go','▶　생존 시작')+'</div>'+controls
 if(s==='pause')html='<section class="window"><div class="eyebrow">WAVE '+night+'　·　BEST '+record+'</div><h1>일시 정지</h1><p>기지와 생존자를 최대한 오래 지키세요. 5웨이브마다 대규모 습격 뒤에 보스가 옵니다.<br>보스를 처치하면 새 총을 자동으로 장착합니다. 탄창이 비면 자동 장전됩니다.</p>'+controls+'<div class="actions">'+btn('home','처음 화면','')+btn('resume','▶　계속하기')+'</div></section>'
 if(s==='shop')html=shop()
 if(s==='lose')html='<section class="window"><div class="eyebrow">GAME OVER　·　BEST WAVE '+record+'</div><h1>'+(p.hp<=0?'생존자가 감염됐습니다':'기지가 무너졌습니다')+'</h1><p>'+stats+'</p><div class="actions">'+btn('home','처음 화면','')+btn('go','다시 도전')+'</div></section>'
 screenUI.innerHTML=html
 if(s==='lose'&&window.FiveRak)FiveRak.submitScore(night)
 if(s==='play')drawBelt()
 if(s==='shop')dayTick(performance.now())
}
function items(){return [
 ['빠른 장전','장전 시간 −10%',80+rapid*40,rapid>=5,rapid],
 ['전투화','이동 속도 +6%',70+boots*35,boots>=5,boots],
 ['탄환 강화','공격력 +20%',95+power*45,power>=5,power],
 ['기지 강화 Lv.',base.armor===4?'포탑 최대 Lv.10':'체력 +60 · 포탑 Lv.'+(turretLimit()+1),90,base.armor>=4,base.armor+1]
]}
function shop(){
 const grid=items().map(([name,desc,cost,done,l],i)=>
 '<button class="item '+(i===3?'baseItem':'')+'" data-action="buy'+i+'" '+(done||money<cost?'disabled':'')+'><span>'+name+' '+l+'<small>'+desc+'</small></span><span class="coins">'+(done?'최대':cost+' G')+'</span></button>').join('')
 const guns=turrets.map((t,i)=>{
 const max=t.lvl>=turretLimit(),locked=max&&base.armor<4,price=buildCost[t.lvl],st=towerStats(Math.min(10,t.lvl+1))
 return '<button class="tower '+(locked?'locked':'')+'" title="공격력 '+st.damage+' · 사거리 '+st.range+' · '+st.interval.toFixed(2)+'초마다 발사" data-action="tower'+i+'" '+(max||money<price?'disabled':'')+'><span>'+(i+1)+'번 '+(t.lvl?'Lv.'+t.lvl:'설치')+'</span><b>'+(max?(locked?'기지 강화 필요':'최대'):(t.lvl?'↑ ':'')+price+' G')+'</b></button>'
 }).join('')
 const n=Math.ceil((night+1)/5)*5,w=gun()
 return '<div class="sunClock"><span>☀ 아침 정비</span><b id="timer">01:00</b></div>'+
 '<section class="day"><header><strong>웨이브 '+night+' 완료</strong><span>기지 Lv.'+(base.armor+1)+'　'+baseNames[base.armor]+'　·　체력 전부 회복</span><b class="coins">'+money+' G</b></header>'+
 '<div class="columns"><div><h2>자동 포탑　'+turrets.filter(t=>t.lvl).length+'/6 <small>최대 Lv.'+turretLimit()+'</small></h2><div class="tgrid">'+guns+'</div><small>왼쪽부터 1~6번 · 강화 시 공격력, 사거리, 연사력 증가</small></div>'+
 '<div><h2>상점 <small>이번 게임 내내 유지</small></h2><div class="grid">'+grid+'</div><small>다음 보스　'+n+' 웨이브 · '+bossName(n)+'</small></div>'+
 '<div class="gear"><h2>'+(prize?'획득　'+weapon(bossCount).name:'보유 무기')+'</h2><div class="belt">'+beltHTML()+'</div><b style="color:'+w.col+'">'+w.name+'</b><small>'+w.desc+'</small>'+btn('next','아침 스킵　▶')+'</div></div></section>'
}
function buy(i){
 const [,,cost,done]=items()[i]
 if(mode!=='shop'||done||money<cost)return
 money-=cost
 if(i===0)rapid++
 if(i===1)boots++
 if(i===2)power++
 if(i===3){base.armor++;base.hp+=60;base.max+=60}
 tone(554,880,.14);change('shop')
}
function action(id){
 audioOn()
 if(id==='go'){reset();begin()}
 if(id==='home')intro()
 if(id==='next'&&mode==='shop'){night++;begin()}
 if(id.startsWith('tower'))build(+id.slice(5))
 if(id.startsWith('slot'))switchGun(+id.slice(4))
 if(id==='resume')change('play')
 if(id.startsWith('buy'))buy(+id.slice(3))
}
function intro(){reset();p.x=757;p.y=628
 for(let [x,y,k] of [[259,319,0],[307,488,0],[252,639,0],[399,810,0],[1400,348,0],[1327,487,1],[1455,681,2],[1240,811,0],[1078,618,0]])spawn(k,x,y)
 change('start')
}
function say(msg,t=2){notice=msg;noticeTime=t}
function begin(){
 reserve=[];for(let t of turrets){t.cd=.1+t.slot*.035;t.flash=0}
 waveKills=0;queue=[];enemies=[];particles=[];traces=[];acid=[];floats=[];elapsed=0;shake=flash=baseFlash=0
 hazards=[];prize=false;phase='swarm';total=waveSize(night);saveWave()
 Object.assign(p,{x:820,y:623,cool:0,inv:1,roll:0,moving:false,fire:0});wear(gunTier)
 for(let i=0;i<total;i++){
 let k=0
 if(night>=2&&i%4===2)k=1
 if(night>=3&&i%8===4)k=2
 if(night>=4&&i%9===7)k=3
 if(night>=6&&i%7===3)k=1
 queue.push(k)
 }
 for(let [x,y] of [[1540,510],[180,400],[510,910]])spawn(queue.shift(),x,y)
 spawnIn=1.75;change('play')
 say(night%5===0?'대규모 습격!  모두 처치하면 보스 출현':['','끝없이 몰려오는 좀비를 막으세요','빠른 러너가 나타납니다','탱커는 집중 사격하세요','초록색 독을 피하세요'][night]||'웨이브 '+night+'  ·  기지를 지키세요',2.2)
 if(night===2)say('초록빛 정예 좀비  ·  체력과 보상 2배',2.6)
 tone(260,160,.24);tone(330,190,.32,.04,'triangle',.22)
}
function spawn(k,x,y,entry){
 const s=cfg.zombies[k],tier=tierAt(night)
 if(x==null){
 const edge=entry??Math.floor(Math.random()*3)
 x=edge===2?rand(365,1240):edge===0?-32:W+32
 y=edge===2?H+75:rand(345,620)
 }
 const elite=night>=2&&phase==='swarm'&&enemies.filter(o=>o.elite&&o.hp>0).length<2&&Math.random()<Math.min(.10,.055+.002*night)
 const hp=Math.round(s.hp*healthScale(night)*(elite?2:1))
 enemies.push({...s,k,x,y,hp,max:hp,elite,damage:Math.round(s.damage*(1+.065*tier)*(elite?1.5:1)),reward:s.reward*(elite?2:1),hit:0,step:rand(0,6),cd:.48,attack:0,side:x>830?-1:1,speed:s.speed*(1+Math.min(.8,.05*(night-1)))*(elite?1.08:1)})
}
function bossEntry(){
 phase='boss'
 const id=bossOf(night),tier=tierAt(night)
 const hp=Math.round((tier===0?1850:weapon(tier).damage*weapon(tier).pellets/weapon(tier).delay*(12+tier*.6))*(1+.025*tier))
 const z={...cfg.zombies[4],k:4,id,hp,max:hp,x:p.x>820?340:1330,y:740,h:229,r:88,side:p.x>820?1:-1,hit:0,attack:0,step:0,cd:.82,spell:.62,turn:0,dash:0}
 enemies.push(z);tone(95,28,1,.09,'sawtooth')
 say(bossName(night)+' 등장!',1.1)
}
function cast(z){
 const cycle=Math.floor((night-1)/25)
 const id=cycle&&z.turn%2?otherSkill(night):z.id
 z.turn++
 const spec=types[id],angle=Math.atan2(p.y-z.y,p.x-z.x)
 function zone(x,y,r,warning,active,extra={}){
 hazards.push({id,x,y,r,warning,max:warning,life:active,col:spec.col,triggered:false,...extra})
 }
 if(id===0){
 let len=0
 for(let d=10;d<760;d+=10){
 const x=z.x+Math.cos(angle)*d,y=z.y+Math.sin(angle)*d
 if(x<100||x>W-100||y<500||y>H-35)break
 len=d
 }
 zone(z.x,z.y,77,.93,.35,{angle,len})
 }
 if(id===1)for(let i=-1;i<=1;i++)zone(clamp(p.x+i*221,65,W-65),clamp(p.y+(i?85:0),280,900),110,1.1,3.1)
 if(id===2)for(let x of [200,1450])zone(x,530,69,1,.34)
 if(id===3)for(let i=0;i<5;i++)zone(clamp(p.x+(i-2)*152,45,W-45),p.y,90,.82+Math.abs(i-2)*.18,.25)
 if(id===4)zone(z.x,z.y,0,1.1,3.6)
 say(spec.skill+'  ·  '+spec.hint,1.8)
 tone(180+id*80,620,.46,.044,'triangle')
 z.spell=Math.max(2.45,3.9-.13*cycle)+(id===2?1:0)
 z.wind=1.2
}
function bossAI(z,dt){
 z.hit-=dt;z.cd-=dt;z.spell-=dt;z.wind=(z.wind||0)-dt
 if(z.dash>0){
 z.dash=Math.max(0,z.dash-dt)
 const f=1-z.dash/.35
 z.x=z.fromX+(z.toX-z.fromX)*f;z.y=z.fromY+(z.toY-z.fromY)*f
 if(dist(p,z)<94)hurt(29,false)
 if(!z.dash){shake=9;burst(z.x,z.y,'#ff6331',22)}
 return
 }
 z.side=p.x<z.x?-1:1
 if(z.spell<=0){cast(z);return}
 if(z.wind>0)return
 const d=dist(p,z)
 if(d<104&&z.cd<=0){hurt(24,false);z.cd=1.18}
 const dx=p.x-z.x,dy=p.y-z.y
 if(p.y<445&&d>125&&z.y<=502&&Math.abs(dx)<120&&z.cd<=0){hurt(19,true);z.cd=1.4}
 if(d>125){
 const v=Math.min(118,69+night*.8)*dt/d
 z.x=clamp(z.x+dx*v,106,W-106);z.y=clamp(z.y+dy*v,500,H-35);z.step+=dt*6
 }else if(p.y<445&&z.cd<=0){hurt(19,true);z.cd=1.4}
}
function tickSkills(dt){
 const boss=enemies.find(z=>z.k===4)
 if(!boss){hazards=[];return}
 for(let a of hazards){
 a.warning-=dt
 if(a.warning>0)continue
 if(!a.triggered){
 a.triggered=true;burst(a.x,a.y,a.col,15);tone(108,32,.21,.07,'sawtooth')
 if(a.id===0)Object.assign(boss,{dash:.35,fromX:a.x,fromY:a.y,toX:a.x+Math.cos(a.angle)*a.len,toY:a.y+Math.sin(a.angle)*a.len})
 if(a.id===2)spawn(1,a.x,a.y)
 if(a.id===3)shake=7
 }
 a.life-=dt
 if(a.id===1&&dist(p,a)<a.r)hurt(12,false)
 if(a.id===3&&dist(p,a)<a.r)hurt(25,false)
 if(a.id===4){
 a.r+=450*dt
 if(Math.abs(dist(p,a)-a.r)<27)hurt(23,false)
 }
 }
 hazards=hazards.filter(a=>a.life>0)
}
function advanceWave(dt){
 if(phase==='warning'){
 remaining-=dt
 if(remaining<=0)bossEntry()
 return
 }
 if(phase==='swarm'){
 spawnIn-=dt
 if(queue.length&&spawnIn<=0&&enemies.length<38){
 const pair=night>=5&&queue.length>1&&queue.length%(night%5===0?5:7)===0
 if(pair){
 const side=Math.floor(Math.random()*2)
 spawn(queue.shift(),undefined,undefined,side);spawn(queue.shift(),undefined,undefined,1-side)
 }else spawn(queue.shift())
 spawnIn=rand(.84,1.23)*Math.max(.47,1.43-Math.min(night,5)*.085-Math.max(0,night-5)*.026)
 }
 }
 guard(dt)
 enemies=enemies.filter(z=>z.hp>0)
 for(let z of enemies)if(z.k===4)bossAI(z,dt);else enemy(z,dt)
 tickSkills(dt)
 if(p.hp<=0||base.hp<=0){chime(false);change('lose');return}
 if(enemies.length||queue.length)return
 acid=[]
 if(phase==='swarm'&&night%5===0){
 phase='warning';remaining=2.1;noticeTime=0;tone(90,200,.6,.07,'sawtooth')
 p.ammo=gun().mag;p.reload=0;p.cd=0
 return
 }
 heal();hazards=[];chime(true);delay=prize?2.15:1.15
 change('clear');say(prize?'새 무기 장착!  '+gun().name:'방어 성공!　'+waveKills+' 처치',delay)
}
function pause(){if(mode==='play')change('pause');else if(mode==='pause')change('play')}
function reload(){if(!p.reload&&p.ammo<gun().mag){p.reload=gun().reload;tone(180,58,.09)}}
function movement(){let dx=+keys.has('KeyD')-keys.has('KeyA'),dy=+keys.has('KeyS')-keys.has('KeyW'),len=Math.hypot(dx,dy)||1;return [dx/len,dy/len]}
function roll(){
 if(p.cool>0)return
 let [x,y]=movement();p.dx=x||y?x:Math.cos(p.angle);p.dy=x||y?y:Math.sin(p.angle);p.roll=.29;p.cool=1.85;p.inv=.38;tone(370,48,.22,.04,'triangle')
}
function bind(){
 $('#audio').onclick=toggleSound;$('#full').onclick=fullscreen;$('#pause').onclick=pause
 screenUI.onclick=e=>{let b=e.target.closest('button');if(b)action(b.dataset.action)}
 window.onkeydown=e=>{
 if(settingsOpen||e.metaKey||e.ctrlKey||e.altKey)return
 let k=e.code
 if(e.isComposing||e.keyCode===229)return
 if($('dialog[open]')||e.target.closest('a'))return
 if(!e.repeat&&['play','shop'].includes(mode)){
 if(k==='KeyQ'){cycleGun();return}
 if(/^(Digit|Numpad)[1-6]$/.test(k)){switchGun(Number(k.at(-1))-1);return}
 }
 if(['Space','Enter','Escape'].includes(k))e.preventDefault()
 if(e.repeat)return
 if(k==='KeyM')toggleSound()
 if(k==='KeyF')fullscreen()
 if(k==='Escape'||k==='KeyP')pause()
 if(k==='Enter'){if(['start','lose'].includes(mode))action('go');else if(mode==='shop')action('next');else if(mode==='pause')pause()}
 if(mode==='play'){keys.add(k);if(k==='KeyR')reload();if(k==='Space')roll()}
 }
 window.onkeyup=e=>keys.delete(e.code)
 canvas.onwheel=e=>{if(mode==='play'){e.preventDefault();if(e.deltaY)cycleGun(Math.sign(e.deltaY))}}
 function point(e){let b=canvas.getBoundingClientRect();aim.x=(e.clientX-b.left)*W/b.width;aim.y=(e.clientY-b.top)*H/b.height}
 canvas.onpointermove=point
 canvas.onpointerdown=e=>{if(mode==='play'&&e.button===0){audioOn();point(e);shooting=true;canvas.setPointerCapture(e.pointerId);if(!p.roll)fire()}}
 window.onpointerup=window.onpointercancel=()=>shooting=false
 canvas.onlostpointercapture=()=>shooting=false
 window.onblur=()=>{if(!settingsOpen&&mode==='play')pause()}
 document.onvisibilitychange=()=>{syncMix();if(!settingsOpen&&document.hidden&&mode==='play')pause()}
 canvas.oncontextmenu=e=>e.preventDefault()
}
function burst(x,y,color,count=9){
 for(let i=0;i<count;i++)particles.push({x,y,vx:rand(-195,195),vy:rand(-235,75),life:rand(.13,.4),color,size:rand(3,9)})
}
function damage(z,n,color=gun().col){
 if(z.hp<=0)return
 z.hp-=n;z.hit=.085;burst(z.x,z.y-z.h*.54,color,4)
 if(z.hp>0)return
 if(z.k===4){
 stash();bossCount++;prize=true;wear(bossCount);drawBelt();hazards=[];acid=[]
 burst(z.x,z.y-100,gun().col,58);burst(p.x,p.y-65,gun().col,25)
 say('보스 처치!　'+gun().name+' 장착',2)
 chime(true)
 }
 kills++;waveKills++;money+=z.reward;burst(z.x,z.y-z.h*.54,'#9db559',15)
 floats.push({x:z.x,y:z.y-z.h*.9,life:.71,msg:'+'+z.reward+' G'})
 tone(125,36,.18,.04,'sawtooth')
}
function fire(){
 if(p.cd>0||p.reload>0||p.ammo<=0)return
 const g=gun(),x=p.x,y=p.y-66,id=g.id,upgraded=gunTier>5
 p.angle=Math.atan2(aim.y-y,aim.x-x)
 p.cd=g.delay;p.fire=.08;p.ammo--;shake=id===4?5:2
 gunshot(id)
 const amount=Math.round(g.damage*(1+.2*power))
 function beam(x,y,ex,ey,chain=false){traces.push({x,y,ex,ey,id,col:g.col,life:id===4?.145:.088,chain})}
 for(let i=0;i<g.pellets;i++){
 const angle=p.angle+(i-(g.pellets-1)/2)*.049,dx=Math.cos(angle),dy=Math.sin(angle),hits=[]
 for(let z of enemies){
 if(z.hp<=0)continue
 let ax=z.x-x,ay=z.y-z.h*.51-y,rx=z.r+11,ry=z.h*.56
 let a=(dx/rx)**2+(dy/ry)**2,b=dx*ax/rx**2+dy*ay/ry**2,f=(ax/rx)**2+(ay/ry)**2-1,d=b*b-a*f
 if(d<0)continue
 let t=f<=0?0:(b-Math.sqrt(d))/a
 if(t>=0&&t<2100)hits.push({t,z})
 }
 hits.sort((a,b)=>a.t-b.t)
 const pierce=id>=4||upgraded,range=pierce?2100:(hits[0]?.t??2100)
 beam(x+dx*78,y+dy*78,x+dx*range,y+dy*range)
 for(let {z} of hits){
 if(z.hp<=0)continue
 damage(z,amount)
 const ox=z.x,oy=z.y-z.h*.5
 if(id===2||id===5||upgraded){
 let r=id===2?149:176
 traces.push({ring:true,x:ox,y:oy,life:.22,col:g.col,r})
 for(let o of enemies)if(o.hp>0&&o!==z&&dist(z,o)<r)damage(o,Math.round(amount*.56))
 }
 if(id===3){
 const near=enemies.filter(o=>o!==z&&o.hp>0&&dist(o,z)<365).sort((a,b)=>dist(a,z)-dist(b,z))[0]
 if(near){beam(ox,oy,near.x,near.y-near.h*.5,true);damage(near,Math.round(amount*.72))}
 }
 if(!pierce)break
 }
 }
 if(!p.ammo)reload()
}
const hitDuration=.52
function hurt(n,atBase){
 if(atBase){base.hp=Math.max(0,base.hp-Math.ceil(n*(1-.105*base.armor)));baseFlash=.32;burst(840,411,'#ff994a');shake=6}
 else if(p.inv<=0){p.hp=Math.max(0,p.hp-n);p.inv=.62;flash=hitDuration;shake=10}else return
 tone(116,38,.19,.065,'triangle')
}
function walkable(x,y){
 const r=level.collision.actorRadius
 return x>=r&&x<=W-r&&y>=r&&y<=H-r&&!level.collision.rects.some(([a,b,w,h])=>(x-clamp(x,a,a+w))**2+(y-clamp(y,b,b+h))**2<=r*r)
}
function enemy(z,dt){
 z.cd-=dt;z.hit-=dt;z.attack-=dt
 const left=z.x<454,right=z.x>1207
 const bx=clamp(z.x,470,1190),by=clamp(z.y,310,(z.x<505||z.x>1152)?385:434)
 let dBase=Math.hypot(bx-z.x,by-z.y),dp=dist(p,z)
 let chase=dp<Math.max(185,Math.min(420,dBase+100))||z.k===1&&dp<450
 let dx=(chase?p.x:bx)-z.x,dy=(chase?p.y:by)-z.y
 let l=Math.hypot(dx,dy)||1
 if(Math.abs(dx)>5)z.side=dx<0?-1:1
 let close=dBase<z.r+16,playerClose=dp<z.r+30
 if(z.k===3&&l<370){
 if(z.cd<=0){
 let toBase=!chase,tx=toBase?bx:p.x,ty=toBase?by-37:p.y-56,ox=z.x,oy=z.y-65,span=Math.max(.34,Math.hypot(tx-ox,ty-oy)/260)
 acid.push({x:ox,y:oy,vx:(tx-ox)/span,vy:(ty-oy)/span,life:span,damage:z.damage,toBase})
 z.attack=.23;z.cd=2.25;tone(450,120,.27,.03,'triangle')
 }
 return
 }
 if(playerClose||close&&(!chase||dp>115)){
 if(z.cd<=0){hurt(z.damage,!playerClose);z.attack=.22;z.cd=z.k===4?1.25:1.02}
 return
 }
 if(chase&&((left&&p.x>454||right&&p.x<1207)&&z.y<465)){dx=0;dy=1;l=1}
 let vx=dx/l,vy=dy/l
 for(let o of enemies){
 if(z===o||o.hp<=0)continue
 let r=(z.r+o.r)*.88,a=dist(z,o)
 if(a<r&&a>.01){vx+=(z.x-o.x)/a*(1-a/r)*1.55;vy+=(z.y-o.y)/a*(1-a/r)*1.55}
 }
 let speed=z.speed*dt*(z.hit>0&&z.k<2?.35:1)
 let nx=z.x+vx*speed,ny=z.y+vy*speed
 if(nx>446&&nx<1215&&ny<395||nx>494&&nx<1165&&ny<444){
 if(chase){if(z.y>=444)ny=z.y;else nx=z.x}
 else{hurtIfReady(z);return}
 }
 z.x=nx;z.y=ny;z.step+=speed*.057
}
function hurtIfReady(z){if(z.cd<=0){hurt(z.damage,true);z.cd=1.1;z.attack=.22}}
function update(dt){
 for(let list of [particles,acid,traces,floats])for(let i=list.length-1;i>=0;i--){
 let a=list[i];a.life-=dt
 if(list===particles){a.x+=a.vx*dt;a.y+=a.vy*dt;a.vy+=600*dt}
 if(list===floats)a.y-=95*dt
 if(list===acid){
 a.x+=a.vx*dt;a.y+=a.vy*dt
 if(Math.hypot(a.x-p.x,a.y-p.y+56)<44){hurt(a.damage,false);a.life=0;a.toBase=false}
 if(a.life<=0){if(a.toBase)hurt(a.damage,true);burst(a.x,a.y,'#c2ff48')}
 }
 if(a.life<=0)list.splice(i,1)
 }
 shake=Math.max(0,shake-52*dt);flash-=dt;baseFlash-=dt;noticeTime-=dt
 if(mode==='clear'){delay-=dt;if(delay<=0)enterDay();return}
 elapsed+=dt
 for(let k of ['inv','cool','cd','roll','fire'])p[k]=Math.max(0,p[k]-dt)
 if(p.reload>0){p.reload=Math.max(0,p.reload-dt);if(!p.reload){p.ammo=gun().mag;tone(310,640,.095)}}
 let [dx,dy]=movement(),speed=325*(1+boots*.06)
 if(p.roll>0){dx=p.dx;dy=p.dy;speed=710}
 let nx=p.x+dx*speed*dt,ny=p.y+dy*speed*dt
 if(walkable(nx,p.y))p.x=nx
 if(walkable(p.x,ny))p.y=ny
 p.moving=!!(dx||dy)
 if(p.moving)p.step+=dt*15
 p.angle=Math.atan2(aim.y-p.y+66,aim.x-p.x)
 if(shooting&&!p.roll)fire()
 advanceWave(dt)
}
// Outlines in the approved concept's original texture coordinates.
let atlas={}
function cut(name,path,source=art){
 let nums=path.match(/\d+/g).map(Number),xs=nums.filter((_,i)=>!(i%2)),ys=nums.filter((_,i)=>i%2),x=Math.min(...xs),y=Math.min(...ys)
 let tex=document.createElement('canvas');tex.width=Math.max(...xs)-x;tex.height=Math.max(...ys)-y
 let g=tex.getContext('2d');g.translate(-x,-y);g.clip(new Path2D(path+'Z'));g.drawImage(source,0,0)
 atlas[name]={tex,x,y}
}
function prepare(){
 cut('head','M424 331 L432 322 458 320 480 332 482 339 508 350 511 362 504 370 477 363 461 365 425 357',turretArt)
 cut('foot','M440 361 L469 362 469 370 477 373 491 383 491 400 420 396 420 383 437 373 440 371',turretArt)
 cut('hero','M706 561 L711 559 711 546 719 539 734 539 735 534 732 534 734 523 731 518 739 513 739 507 748 507 751 501 761 504 778 501 778 506 790 501 790 511 796 512 796 518 790 522 793 525 787 529 785 550 778 557 778 592 771 597 745 597 732 590 732 587 717 587 707 580')
 cut('arm','M743 559 L749 551 757 552 767 556 783 556 790 553 809 553 805 572 791 575 787 580 757 576 745 572')
 cut('gun','M786 553 L789 541 803 541 804 534 820 534 820 540 836 540 836 535 840 535 840 540 846 540 846 555 825 555 823 574 811 575 812 556 789 557')
 cut('leg1','M733 589 L756 592 753 608 749 615 745 628 721 628 722 613 730 604')
 cut('leg2','M753 591 L776 589 787 599 787 615 794 618 794 626 767 626 767 609 751 604')
 cut('normal','M1037 516 L1044 509 1053 508 1053 503 1075 503 1083 510 1088 519 1084 531 1096 532 1107 540 1118 559 1118 572 1113 573 1115 585 1129 594 1132 613 1111 613 1110 604 1096 593 1091 583 1086 585 1085 603 1090 606 1089 613 1066 613 1066 604 1071 602 1071 581 1083 570 1079 561 1067 567 1043 567 1043 573 1022 571 1022 552 1030 549 1060 550 1060 546 1046 546 1047 539 1040 538')
 cut('runner','M1278 393 L1290 392 1293 385 1333 382 1328 395 1324 401 1347 403 1358 409 1369 425 1366 434 1354 432 1345 422 1342 441 1356 451 1371 444 1379 450 1381 464 1370 465 1366 457 1351 465 1338 457 1323 464 1308 489 1302 491 1289 484 1293 474 1301 475 1312 451 1321 442 1322 437 1302 445 1292 444 1290 430 1314 429 1313 423 1284 423')
 cut('tank','M1379 549 L1392 547 1391 539 1405 539 1405 532 1431 532 1445 550 1467 546 1488 552 1503 575 1516 601 1516 626 1506 651 1467 651 1468 630 1477 622 1468 602 1468 626 1475 651 1502 650 1509 672 1504 686 1470 686 1465 662 1442 647 1434 664 1441 671 1436 687 1399 687 1399 672 1407 663 1404 647 1419 626 1414 611 1402 603 1390 625 1397 635 1390 657 1364 657 1355 649 1356 621 1369 587 1385 577')
 cut('heart','M20 31 L32 20 50 20 53 26 62 19 75 20 85 32 84 46 55 73 45 73 20 48')
 cut('moon','M684 29 L698 15 714 11 723 14 707 27 708 43 721 51 735 48 733 57 715 65 696 61 684 49')
 cut('shield','M734 121 L754 114 774 121 772 144 755 158 735 144')
 cut('ammo','M1447 902 L1447 874 1454 862 1460 874 1460 902')
 cut('spark','M847 537 L856 535 857 525 865 525 865 534 884 531 880 541 914 544 914 548 888 550 894 556 874 554 874 566 864 558 861 570 853 564 847 553')
}
function sprite(name,x,y,w,h){
 const a=atlas[name];c.drawImage(a.tex,x??a.x,y??a.y,w??a.tex.width,h??a.tex.height)
}
function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.floor(x),Math.floor(y),Math.round(w),Math.round(h))}
function glow(x,y,r,rgb,str){
 let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+str+')');g.addColorStop(1,'rgba('+rgb+',0)');rect(x-r,y-r,r*2,r*2,g)
}
function shadow(x,y,w){c.fillStyle='#080e29a6';c.beginPath();c.ellipse(x,y,w,w*.19,0,0,Math.PI*2);c.fill()}
function pivot(x,y,r,fn){c.save();c.translate(x,y);c.rotate(r);c.translate(-x,-y);fn();c.restore()}
function unpack(){
 atlas.gun0={...atlas.gun,url:atlas.gun.tex.toDataURL()}
 const boxes=[[0,348,53,423],[349,689,36,429],[689,1044,50,430],[1044,1386,35,429],[1386,1774,16,430],[8,342,557,775],[361,690,558,780],[701,1040,530,790],[1046,1418,580,773],[1421,1768,525,782]]
 boxes.forEach(([x,x2,y,y2],i)=>{
 let name=i<5?'boss'+i:'gun'+(i-4)
 const w=x2-x,h=y2-y,tex=document.createElement('canvas')
 tex.width=w;tex.height=h
 const g=tex.getContext('2d')
 g.drawImage(sheet,x,y,w,h,0,0,w,h)
 const data=g.getImageData(0,0,w,h),b=data.data
 for(let j=0;j<b.length;j+=4){
 const r=b[j],v=b[j+1],u=b[j+2]
 if(r>146&&u>133&&v<82&&r>u*.79)b[j+3]=0
 else if(r>100&&u>97&&v<50&&Math.abs(r-u)<40){b[j]=45;b[j+2]=51}
 }
 g.putImageData(data,0,0)
 atlas[name]={tex,url:tex.toDataURL()}
 })
}
function gunArt(idle){
 const g=gun(),id=g.id
 if(id===0){
 sprite('gun');rect(798,545,32,4,'#ffd85f');rect(834,543,6,9,'#ff8935')
 }else{
 const tex=atlas['gun'+id].tex,w=id===4?125:108,h=w*tex.height/tex.width
 c.save();c.shadowColor=g.col;c.shadowBlur=8
 c.drawImage(tex,785,546-h*.48,w,h);c.restore()
 }
 if(p.fire>0||idle&&Math.sin(time*3)>.36){
 c.save();c.translate(id===4?61:id?45:0,0)
 c.shadowColor=g.col;c.shadowBlur=21;c.filter='hue-rotate('+[0,-26,48,231,155,5][id]+'deg) saturate(1.7)'
 sprite('spark');c.restore()
 }
}
function giant(z){
 const tex=atlas['boss'+z.id].tex,w=z.h*tex.width/tex.height,col=types[z.id].col
 const bounce=Math.floor(5*Math.abs(Math.sin(z.step)))+(z.id===2?10+Math.round(Math.sin(4*time)*7):0)
 shadow(z.x,z.y,w*.53)
 c.save();c.translate(z.x,z.y-bounce);c.scale(-z.side,1)
 c.shadowColor=col;c.shadowBlur=z.wind>0?36:13
 if(z.hit>.035)c.filter='brightness(1.65)'
 c.rotate(z.dash?-.26:Math.sin(z.step)*.035)
 c.drawImage(tex,-w/2,-z.h,w,z.h)
 c.restore()
}
function arc(x,y,r,col,fill,line=4){
 c.beginPath();c.arc(x,y,r,0,Math.PI*2)
 if(fill){c.fillStyle=fill;c.fill()}
 c.strokeStyle=col;c.lineWidth=line;c.stroke()
}
function drawSkills(){
 for(const a of hazards){
 c.save()
 const waiting=a.warning>0,f=waiting?a.warning/a.max:0
 c.shadowColor=a.col;c.shadowBlur=11
 if(a.id===0){
 c.translate(a.x,a.y);c.rotate(a.angle)
 rect(0,-74,a.len,148,'#e317262f')
 for(let v of [-74,74])rect(0,v,a.len,5,'#ff6149')
 for(let j=45;j<a.len;j+=80){
 c.beginPath();c.moveTo(j-26,-24);c.lineTo(j,0);c.lineTo(j-26,24);c.strokeStyle='#ffce95';c.lineWidth=7;c.stroke()
 }
 }else if(a.id===4){
 arc(a.x,a.y,waiting?98:a.r,a.col,waiting?'#ef61283d':null,waiting?5:18)
 if(!waiting)arc(a.x,a.y,a.r,'#fff4aa',null,5)
 }else{
 arc(a.x,a.y,a.r,a.col,a.col+(waiting?'2e':'66'))
 if(waiting)arc(a.x,a.y,a.r*f,'#fff7d2',null,3)
 if(!waiting&&a.id===3){
 c.beginPath();c.moveTo(a.x,a.y);for(let j=1;j<11;j++)c.lineTo(a.x+rand(-52,52),a.y-j*98)
 c.strokeStyle=a.col;c.lineWidth=16;c.stroke();c.strokeStyle='#fff';c.lineWidth=6;c.stroke()
 }
 }
 c.restore()
 }
}
function drawBeams(){
 for(let a of traces){
 c.save();c.globalAlpha=Math.min(1,a.life*11);c.shadowBlur=12;c.shadowColor=a.col
 if(a.ring){arc(a.x,a.y,a.r*(1-a.life/.22),a.col,a.col+'22',5)}
 else{
 c.beginPath();c.moveTo(a.x,a.y)
 if(a.chain||a.id===4)for(let i=1;i<28;i++)c.lineTo(a.x+(a.ex-a.x)*i/28+rand(-9,9),a.y+(a.ey-a.y)*i/28+rand(-9,9))
 c.lineTo(a.ex,a.ey);c.lineWidth=[4,6,10,7,13,14][a.id];c.strokeStyle=a.col;c.stroke()
 c.lineWidth=a.id>=4?5:2;c.strokeStyle='#fffbe2';c.stroke()
 }
 c.restore()
 }
}
function drawWave(){
 const n=Math.ceil(night/5)*5,id=bossOf(night),spec=types[id]
 const boss=enemies.find(z=>z.k===4)
 if(phase==='warning'){
 rect(419,500,834,159,'#0c0c23ef');rect(419,500,834,5,spec.col)
 label('보스 출현  ·  '+bossName(night),836,553,41,spec.col)
 label(bossHint(night),836,616,27)
 }else if(boss){
 const a=atlas['boss'+id].tex
 rect(1080,90,561,85,'#0c1228ed');if(simple)rect(1107,104,51,51,spec.col);else c.drawImage(a,1093,94,74,76)
 label(bossName(night)+'  ·  '+(night>25&&boss.turn%2===0&&boss.turn>0?types[otherSkill(night)].skill:spec.skill),1180,117,night>25?21:24,spec.col,'left')
 bar(1181,140,439,22,boss.hp/boss.max,spec.col,'#fff7ba',3)
 label(boss.hp+' / '+boss.max,1400,152,18)
 }else if(mode==='play'){
 const rem=enemies.length+queue.length
 rect(26,83,263,80,'#0c1026dc')
 label('남은 좀비  '+rem+(phase==='swarm'?' / '+total:''),44,108,23,'#fff','left')
 label(phase==='boss'?'남은 소환수 처치':night%5===0?'대규모 습격  ·  보스 임박':'다음 보스  WAVE '+n,44,142,20,spec.col,'left')
 }
}

function hero(){
 let idle=mode==='start',angle=idle?-.01:p.angle,face=Math.cos(angle)<0?-1:1,walk=p.moving&&!idle?Math.sin(p.step):0
 shadow(p.x,p.y,58);c.save()
 if(p.inv>0&&flash>0&&Math.floor(time*20)%2)c.globalAlpha=.52
 c.translate(Math.round(p.x),Math.round(p.y)-62);c.scale(face,1)
 if(p.roll)c.rotate(Math.PI*2*(1-p.roll/.29)*(p.dx*face<0?-1:1))
 c.translate(-757,-566)
 pivot(764,595,-walk*.47,()=>sprite('leg2'))
 pivot(745,595,walk*.47,()=>sprite('leg1'))
 c.translate(0,Math.round(-Math.abs(walk)*4+Math.sin(time*3)*1.4))
 sprite('hero')
 let aimAngle=Math.atan2(Math.sin(angle),Math.abs(Math.cos(angle)))
 pivot(755,562,p.reload?.96:aimAngle*.72,()=>{
 c.translate(p.fire>0?-5:0,0);sprite('arm')
 pivot(796,552,p.reload?0:aimAngle*.28,()=>{
 gunArt(idle)
 })
 })
 c.restore()
}
function zombie(z){
 if(z.k===4){giant(z);return}
 let kind=z.k===1?'runner':z.k===2||z.k===4?'tank':'normal',s=atlas[kind].tex
 let t=mode==='start'?time*2+z.step:z.step,bob=Math.round(Math.abs(Math.sin(t))*5)
 shadow(z.x,z.y,z.r*1.35)
 c.save();c.translate(Math.round(z.x),Math.round(z.y));c.scale(-z.side*z.h/s.height,z.h/s.height)
 if(z.hit>0)c.filter='brightness(2.6)';else if(z.k===3)c.filter='hue-rotate(52deg) saturate(2.6)';
 let x=-s.width/2,y=-s.height,hip=Math.floor(s.height*.69),leg=s.height-hip,m=Math.floor(s.width*(kind==="normal"?.642:kind==="tank"?.56:.5))
 for(let i=0;i<2;i++){
 let swing=Math.sin(t)*(i?1:-1)
 pivot(x+m*i+(i?s.width-m:m)*.5,y+hip,swing*.21,()=>c.drawImage(s,m*i,hip,i?s.width-m:m,leg,x+m*i,y+hip-Math.max(0,swing)*4,i?s.width-m:m,leg+2))
 }
 pivot(0,y+hip,(z.attack>0?-.25:0)+Math.sin(t)*.052,()=>c.drawImage(s,0,0,s.width,hip+2,x,y-bob,s.width,hip+3+bob))
 c.restore()
 if(z.hp<z.max||z.k===4){bar(z.x-z.r,z.y-z.h-20,z.r*2,10,z.hp/z.max,'#f05642','#ff9485',2)}
}
const font={W:'1111111515150a',V:'111111110a0a04','0':'0e11131519110e','1':'040c040404040e','2':'0e11010204081f','3':'1e01010e01011e','4':'02060a121f0202','5':'1f10101e01011e','6':'0e10101e11110e','7':'1f010204080808','8':'0e11110e11110e','9':'0e11110f01010e','/':'01010204081010',A:'0e11111f111111',D:'1e11111111111e',E:'1f10101e10101f',N:'11191915131311',I:'1f04040404041f',G:'0f10101711110f',H:'1111111f111111',T:'1f040404040404',K:'11121418141211',L:'1010101010101f',S:'0f10100e01011e'}
function pixel(str,x,y,size,color,center=false,bold=0){
 if(center)x-=(str.length*(6*size+bold)-size)/2
 for(let ch of str){
 let bits=font[ch]
 if(bits)for(let i=0;i<7;i++){let row=parseInt(bits.slice(i*2,i*2+2),16)
 for(let j=0;j<5;j++)if(row&(16>>j))rect(x+j*size,y+i*size,size+bold,size,typeof color==='function'?color(i):color)}
 x+=6*size+bold
 }
}
function label(s,x,y,size=24,color='#fff',align='center'){
 c.font='900 '+size+'px "Apple SD Gothic Neo", sans-serif';c.textBaseline='middle';c.textAlign=align;c.lineWidth=6;c.strokeStyle='#091027';c.strokeText(s,x,y);c.fillStyle=color;c.fillText(s,x,y)
}
function bar(x,y,w,h,v,col,light,b=4){
 rect(x-b,y-b,w+2*b,h+2*b,'#060a21');rect(x,y,w,h,'#e2dfd9');rect(x+b,y+b,w-2*b,h-2*b,'#171831')
 let len=(w-2*b)*clamp(v,0,1)
 rect(x+b,y+b,len,h-2*b,col);rect(x+b,y+b,len,Math.max(1,h*.17),light)
}
function cross(x,y){
 for(let i=0;i<4;i++){c.save();c.translate(x,y);c.rotate(i*Math.PI/2);rect(-4,8,8,16,'#0d0d25');rect(-2,9,4,13,'white');c.restore()}
 rect(x-2,y-2,4,4,'#fff')
}
function title(){
 let g=c.createLinearGradient(0,623,0,H);g.addColorStop(0,'#0a0c2000');g.addColorStop(1,'#06091bef');rect(0,623,W,320,g)
 for(let [s,x,col] of [['DEAD',635,['#fffbed','#f3dfbc']],['NIGHT',999,['#ffae42','#ed542c']]]){
 for(let dx of [-6,0,6])for(let dy of [-6,0,6,12])pixel(s,x+dx,673+dy,11,'#100f25',true,5)
 pixel(s,x,680,11,'#823433',true,5);pixel(s,x,673,11,i=>col[+(i>3)],true,5)
 }
 cross(968,552)
}
function hud(){
 if(simple){flatHud();return}
 sprite('heart');bar(94,32,279,32,p.hp/100,'#e52b46','#ff7163')
 if(mode!=='start')label(p.hp+' / 100',234,50,21)
 if(mode!=='shop'){sprite('moon',665,17,52,54);pixel('WAVE '+String(night).padStart(2,'0'),744,28,4.7,'#fffaed',false,1)}
 sprite('shield',699,111,40,44);bar(742,121,222,25,base.hp/base.max,baseFlash>0?'#ff463b':'#35aafb','#8fddff')
 if(mode==='start'){title();label('무한 생존  ·  최고 웨이브 '+record,836,86,21,'#ffda83');return}
 label(base.hp+' / '+base.max,852,135,19)
 if(mode==='shop')return
 if(mode!=='play'&&mode!=='clear')return
 pixel(money+' G',1250,32,4,'#ffcc59',true,1)
 drawWave()
 rect(1394,848,250,70,'#090c21ed');rect(1394,848,250,4,'#acaac0')
 for(let i=0;i<3;i++)sprite('ammo',1413+i*20,864,14,37)
 pixel(p.ammo+'/'+gun().mag,1494,868,4,'#fffbdf',false,1)
 label(gun().name,1639,824,25,gun().col,'right')
 if(p.reload){bar(p.x-57,p.y-153,114,12,1-p.reload/gun().reload,'#ffc853','#fff4ad',2);label('장전 중',p.x,p.y-176,21)}
 if(p.cool>0)bar(p.x-40,p.y+12,80,8,1-p.cool/1.85,'#8bdaff','#fff',2)
 if(noticeTime>0){let w=Math.min(1020,notice.length*24+65);rect(836-w/2,745,w,58,'#090d25e0');label(notice,836,776,26,'#ffdf94')}
 if(mode==='play')cross(aim.x,aim.y)
}
function drawHitEdges(){
 if(flash<=0)return
 c.save()
 c.globalAlpha=Math.pow(flash/hitDuration,1.15)
 for(const [x,y,dx,dy] of [[0,0,175,0],[W,0,-175,0],[0,0,0,126],[0,H,0,-126]]){
   const fade=c.createLinearGradient(x,y,x+dx,y+dy)
   fade.addColorStop(0,'rgba(255,16,29,.95)')
   fade.addColorStop(.09,'rgba(245,5,26,.75)')
   fade.addColorStop(.42,'rgba(220,0,23,.33)')
   fade.addColorStop(1,'rgba(196,0,24,0)')
   rect(Math.min(x,x+dx),Math.min(y,y+dy),Math.abs(dx)||W,Math.abs(dy)||H,fade)
 }
 c.restore()
}
function draw(){
 c.save();if(shake)c.translate(rand(-shake,shake),rand(-shake,shake))
 if(simple)flatBase();else{
 c.drawImage(plate,0,0)
 glow(1038,76,77,'255,45,28',.32+.32*Math.sin(time*4))
 glow(864,351,113,'255,166,53',.105+.03*Math.sin(time*6))
 daylight();fortress()}
 drawTowers()
 if(baseFlash>0)glow(854,356,335,'255,38,10',baseFlash*1.75)
 drawSkills()
 if(mode!=='shop'){
 const actors=[...enemies,p].sort((a,b)=>a.y-b.y)
 if(simple)for(const a of actors)flatShadow(a)
 for(const a of actors){
 if(a.elite)eliteAura(a,simple)
 if(simple)flatActor(a);else if(a===p)hero();else zombie(a)
 }
 }
 drawBeams()
 for(let a of acid){glow(a.x,a.y,35,'137,255,35',.75);rect(a.x-10,a.y-10,20,20,'#acff32');rect(a.x-5,a.y-5,10,10,'#fff79e')}
 for(let a of particles)rect(a.x,a.y,a.size,a.size,a.color)
 for(let a of floats)label(a.msg,a.x,a.y,25,'#ffda64')
 c.restore()
 drawHitEdges()
 hud()
}
function boot(){
 c.imageSmoothingEnabled=false;prepare();unpack();turretAtlas();makeSilhouettes();setupMixer();setupLooks();bind();soundIcon();intro()
 let last=performance.now()
 function frame(now){let dt=Math.min(.06,(now-last)/1000);last=now;time+=dt
 if(settingsOpen){requestAnimationFrame(frame);return}
 if(mode==='shop')dayTick(now)
 lit=clamp(lit+dt*((mode==='clear'||mode==='shop')?.86:-1.8),0,1)
 if(mode==='play'||mode==='clear')update(dt)
 draw();requestAnimationFrame(frame)}
 requestAnimationFrame(frame)
}
