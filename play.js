const T=window.THREE,$=id=>document.getElementById(id)
const {w,stops,d,id,title}=parent.tripGame()
$('worlds').textContent='★ Stars'
const key='journey-'+id+'-'+d
const [name,sky,haze,land,base,friend,quest,reward]=[
['Bell Mountain','#79ceff','#ffe2a8',0x93c976,0xbb7054,'Momo','Echo the bells','Lantern festival'],
['Kite Carnival','#ffa397','#ffe6a6',0xffbe50,0xc65065,'Pip','Fly through stars','Kite parade'],
['Bubble Bay','#70e6ee','#75bafb',0x49cddc,0x3666c9,'Bloop','Pearl hunt','Pearl crown'],
['Snow Parade','#a49bee','#ffdef0',0xf5ffff,0x6aa5dd,'Flurry','Build a snow pal','Snow dance'],
['Firefly Grove','#64d8bc','#ffeca0',0x89d356,0x387769,'Sprig','Wake the garden','Flower crown']][w]
document.body.style.cssText='--sky:'+sky+';--haze:'+haze
$('title').textContent=name;$('place').textContent=stops[d-1];$('where').textContent=title+' · Day '+d
$('exit').href='#'
$('exit').onclick=e=>{e.preventDefault();parent.closeGame()}
const url=(i,j)=>'#'+j
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a||a.id==='exit')return;e.preventDefault();parent.playDay(+a.hash.slice(1))})
$('days').innerHTML=stops.map((x,j)=>'<a class="'+(j+1===d?'active':'')+'" href="'+url(w,j+1)+'">'+(localStorage['journey-'+id+'-'+(j+1)]?'★ ':'')+(j+1)+'</a>').join('')
$('worlds').onclick=()=>{$('list').innerHTML=$('days').innerHTML;$('album').showModal()}
let ac,muted=true
function ding(k=0){if(muted)return;let o=ac.createOscillator(),g=ac.createGain();o.frequency.value=[392,494,587,784,988,1175][k%6];g.gain.setValueAtTime(.08,ac.currentTime);g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+.55);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+.6)}
$('sound').onclick=()=>{ac??=new AudioContext();ac.resume();muted=!muted;$('sound').textContent=muted?'Sound off':'Sound on';ding()}
if(!T)throw Error('3D unavailable')
const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.1,100),renderer=new T.WebGLRenderer({alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));document.body.prepend(renderer.domElement)
const resize=()=>{camera.aspect=innerWidth/innerHeight;camera.position.set(0,3.7,Math.max(14,8.25/camera.aspect));camera.lookAt(0,.56,0);camera.clearViewOffset();if(innerHeight<=540&&innerWidth>innerHeight)camera.setViewOffset(innerWidth,innerHeight,innerWidth*.13,0,innerWidth,innerHeight);camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
onresize=resize;resize()
scene.add(new T.HemisphereLight(0xfffaff,0xffd1df,1.75))
const light=new T.DirectionalLight(0xfff6dd,2.2);light.position.set(-4,8,5);scene.add(light)
const put=(p,m,x=0,y=0,z=0)=>{p.add(m);m.position.set(x,y,z);return m},group=(p,...v)=>put(p,new T.Group(),...v)
const root=group(scene,0,-.45,0),pet=group(root,0,.45,.45),mats={},sphere=new T.SphereGeometry(1,24,16),cube=new T.BoxGeometry()
function obj(p,g,c,x,y,z,a=1,b=a,e=a){let m=put(p,new T.Mesh(g,mats[c]??=new T.MeshStandardMaterial({color:c,roughness:.68})),x,y,z);m.scale.set(a,b,e);return m}
const ball=(p,c,...v)=>obj(p,sphere,c,...v),box=(p,c,...v)=>obj(p,cube,c,...v),cone=(p,c,x,y,z,r,h,t=0)=>obj(p,new T.CylinderGeometry(t,r,h,12),c,x,y,z)
const white=0xfff9e8,ink=0x201c3c,gold=0xffad12,pink=0xff5060,green=0x00977d,blue=0x247be3,palette=[pink,gold,green,blue,0xac5ee6],N=(n,f)=>Array.from({length:n},(_,i)=>f(i)),sin=Math.sin,cos=Math.cos
let seed=100*w+d+23;const rand=()=> (seed=seed*16807%2147483647)/2147483647
function star(p,x,y,z,r,c=gold){let s=new T.Shape();N(10,j=>{let a=j*Math.PI/5,b=j%2?.53:1;s[j?'lineTo':'moveTo'](b*sin(a),b*cos(a))});s.closePath();return obj(p,new T.ExtrudeGeometry(s,{depth:.23,bevelThickness:.09,bevelSize:.08,bevelSegments:3}),c,x,y,z,r)}
function cloud(p,x,y,z){let g=group(p,x,y,z);for(let i=-1;i<2;i++)ball(g,white,i*.48,i?0:.18,0,i?.48:.62,i?.31:.51,.42);return g}
const clouds=N(12,j=>{let g=cloud(scene,(j%2?1:-1)*(2+rand()*9),-1+rand()*5,-3-rand()*4);g.scale.setScalar(.5+rand());return g})
ball(root,base,0,-.32,0,2.76,.82,2.12);ball(root,land,0,.01,0,2.81,.52,2.17)
ball(root,[0x76ad65,0xec993a,0x2aafcc,0xc5e2ff,0x64b156][w],0,.49,.52,1.03,.07,.67)
function flower(p,x,y,z,c){let g=group(p,x,y,z);N(6,j=>ball(g,c,.17*sin(j*1.047),.17*cos(j*1.047),0,.13));ball(g,gold,0,0,.08,.135);return g}
for(let j=0;j<11;j++){
let a=j*.49-2.45,x=2.23*sin(a),z=-1.52*cos(a),h=.65+rand()*1.05
if(w===0||w===3){
if(Math.abs(a)<1.42){cone(root,w?0x83a8e9:0x9073b1,x,.3+h*.61,z,.78,h*1.35);cone(root,white,x,.3+h*1.08,z,.34,h*.57)}
else{cone(root,0x8f4835,x,.53,z,.09,.67);for(let k=0;k<3;k++)cone(root,k===2&&w?white:0x0d9088,x,.78+k*.26,z,.42-k*.07,.73)}
}else if(w===1){box(root,[0xff7057,0x45b6b0,0xfecc65][j%3],x,.28+h*.32,z,.64,h*.7,.61);cone(root,0xcf405b,x,.28+h*.69,z,.51,.46);box(root,ink,x,.3+h*.48,z+.31,.17,.2,.03)}
else if(w===2){const g=group(root,x,.26,z);N(4,k=>{let t=ball(g,[pink,0xff9662,0x915de0][j%3],(k-1.5)*.15,.29,0,.105,h*(.18+rand()*.3),.11);t.rotation.z=(1.5-k)*.32})}
else{ball(root,0x895036,x,.6,z,.12,.54,.12);ball(root,j%2?green:0x49b759,x,h,z,.52,.62,.5);ball(root,0x9fd640,x+.12,h+.39,z,.37)}
}
N(20,j=>{let a=rand()*6.28;ball(root,j%2?land:base,sin(a)*2.68,-.12,cos(a)*1.96,.14+rand()*.22)})
const eyes=[]
function face(g,y,z){for(let s of [-1,1]){let eye=ball(g,ink,s*.32,y,z,.088,.126,.077);eyes.push(eye);ball(g,white,s*.32-.018,y+.043,z+.066,.028);ball(g,0xff8992,s*.48,y-.13,z-.052,.115,.063,.04)}
let smile=obj(g,new T.TorusGeometry(.11,.023,8,20,Math.PI),ink,0,y-.10,z+.07);smile.rotation.z=Math.PI}
let tail,hat,carrot,scarf,kite,parts=[]
if(w===0){
ball(pet,0x763826,0,.62,0,.78,.68,.64);ball(pet,0x994734,0,1.19,0,.94,.79,.74)
for(let s of [-1,1]){ball(pet,0x582933,s*.77,1.2,0,.36,.25,.18);cone(pet,white,s*.8,1.85,0,.23,.85,.04).rotation.z=-s*.48;ball(pet,ink,s*.4,.15,.28,.25,.24,.28)}
ball(pet,0xffc496,0,.95,.68,.50,.27,.17);for(let s of [-1,1])ball(pet,ink,s*.16,1,.847,.046)
N(5,j=>ball(pet,0xc16a36,(j-2)*.24,1.76-.03*Math.abs(j-2),.41,.26,.29,.26));face(pet,1.28,.71)
}else if(w===1){
ball(pet,0xffb324,0,.68,0,.77,.72,.64);ball(pet,white,0,.53,.44,.54,.5,.27);face(pet,.85,.61);cone(pet,0xff6521,0,.69,.77,.14,.3).rotation.x=Math.PI/2
for(let s of [-1,1])ball(pet,0xff7812,s*.7,.68,0,.22,.4,.28).rotation.z=-s*.68
kite=group(root,0,2.52,.35);box(kite,palette[d%5],0,0,0,1.02,1.02,.09).rotation.z=.785;star(kite,0,0,.06,.28,white);N(6,k=>ball(kite,palette[k%5],sin(k)*.1,-.72-k*.12,0,.08))
}else if(w===2){
ball(pet,0x396de8,0,1,0,1.07,.86,.89);ball(pet,0xbaf7ff,0,.66,.23,.95,.52,.74);face(pet,1.09,.88)
for(let s of [-1,1])ball(pet,0x318be7,s*.94,.86,0,.49,.18,.25).rotation.z=-s*.48
tail=group(pet,.91,1.43,-.49);for(let s of [-1,1])ball(tail,blue,s*.23,.29,0,.19,.48,.13).rotation.z=-s*.65
}else if(w===3){
ball(pet,white,0,.62,0,.84,.76,.76);ball(pet,white,0,1.61,0,.68);face(pet,1.63,.6)
N(3,j=>ball(pet,ink,0,.43+j*.25,.75,.07))
scarf=ball(pet,pink,0,1.11,0,.85,.16,.81);carrot=cone(pet,0xff7024,0,1.56,.84,.119,.43);carrot.rotation.x=1.57;hat=group(pet,0,2.04,0);ball(hat,0x6955cf,0,.13,0,.57,.5,.56);ball(hat,white,0,.63,0,.16);parts=[carrot,scarf,hat];
}else{
ball(pet,0x80cf2d,0,.59,0,.8,.63,.61);ball(pet,0xfdf090,0,.48,.35,.59,.47,.35);ball(pet,0x81d137,0,1.19,0,.96,.55,.68)
for(let s of [-1,1]){ball(pet,0x81d137,s*.4,1.57,0,.36);ball(pet,0xfffee2,s*.36,1.55,.38,.26,.28,.22);ball(pet,green,s*.71,.25,.17,.37,.24,.41)}face(pet,1.47,.59)
}
const crown=group(pet,0,[2.28,1.55,1.98,2.83,2.07][w],.21);crown.visible=false
N(5,j=>{if(w===4)flower(crown,(j-2)*.3,0,0,palette[j]).scale.setScalar(.68);else star(crown,(j-2)*.28,.21-.08*Math.abs(j-2),0,j===2?.23:.15)})
const bits=N(45,i=>{let m=box(scene,palette[i%5],0,0,0,.09,.16,.05);m.visible=false;return m})
function burst(){burstTime=t;bits.forEach(m=>{m.visible=true;m.position.set(0,1,.4);m.userData.v=new T.Vector3((Math.random()-.5)*8,2+Math.random()*5,(Math.random()-.5)*5)})}
const flakes=N(58,i=>ball(scene,w===3?white:w===4?0xffeb56:0xfff7da,rand()*14-7,rand()*10-5,rand()*5-3,.018+rand()*.035))
const clock=new T.Clock()
const parade=group(scene);parade.visible=false
const extras=N(w===4?22:9,j=>{
let g=group(parade),c=palette[(j+d)%5]
if(w===0){cone(g,0xff8a34,0,0,0,.18,.46,.22);ball(g,0xffec79,0,-.21,0,.13);cone(g,pink,0,.25,0,.23,.1,.06)}
if(w===1){box(g,c,0,0,0,.49,.49,.04).rotation.z=.785;N(4,k=>ball(g,white,sin(k)*.05,-.35-k*.1,0,.05))}
if(w===2){ball(g,c,0,0,0,.32,.17,.15);cone(g,gold,-.34,0,0,.18,.22).rotation.z=-1.57;ball(g,ink,.17,.05,.14,.035)}
if(w===3)N(3,k=>box(g,white,0,0,0,.06,.55,.06).rotation.z=k*Math.PI/3)
if(w===4){ball(g,0xffdd22,0,0,0,.095);for(let s of [-1,1])ball(g,white,s*.095,.07,0,.083,.05,.04)}
return g})
function finale(){
parade.visible=true
extras.forEach((g,j)=>{
let v=t-burstTime+j*1.81,a=v*.86,r=1.72+.4*sin(j)
if(!w){g.position.set((j%2?1:-1)*(1.51+.62*sin(j)),(v*1.28)%5-2.35,-.7)}
if(w===1){g.position.set(2.1*sin(a),1.65+.68*cos(v),-1.2+cos(a));g.rotation.z=.45*sin(v)}
if(w===2){g.position.set(2*sin(a),1.4*sin(j*3.34)+.2,1.68*cos(a));g.rotation.y=a;g.rotation.z=.22*sin(v*4)}
if(w===3){g.position.set(2.18*cos(a),2.55-(v*1.35)%5,1.62*sin(a));g.rotation.z=v*2}
if(w===4){g.position.set(r*cos(a),.25+1.52*sin(v*1.3),1.9*sin(a));g.scale.setScalar(.75+.44*sin(v*5))}})
}

// One playfield unit maps to the same distance on both axes, even after rotation.
const [game,tip]=[
 ['Summit Dash','Tap to jump through the stars.'],
 ['Cloud Rider','Tap to flap. Fly through the hoops!'],
 ['Pearl Pop','Tap the floating pearls to pop them.'],
 ['Snow Slalom','Drag left or right to ski between flags.'],
 ['Lily Leap','Tap a glowing lily to hop onto it.']
][w]
const view=new T.OrthographicCamera(-4,4,4,-4,.1,80),arena=group(scene)
view.position.z=18
let t=0,burstTime=-5,playing=false,paused=false,won=false,score=0,combo=0
let px,py,vy,aim,scale,cx,cy,elapsed,fromX,fromY,hop,goal=6+Math.min(4,d-1)
const cv=renderer.domElement,book=$('worlds').onclick
const stopMotion=parent.document.documentElement.dataset.motion==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches||parent.document.documentElement.dataset.motion==='off'
function fit(){
 resize()
 const top=document.querySelector('header').getBoundingClientRect().bottom+4
 const bottom=document.querySelector('footer').getBoundingClientRect().top-4
 scale=Math.max(1,Math.min(innerWidth/8,(bottom-top)/7.4))
 cx=innerWidth/2;cy=(top+bottom)/2
 Object.assign(view,{left:-cx/scale,right:cx/scale,top:cy/scale,bottom:(cy-innerHeight)/scale})
 view.updateProjectionMatrix()
}
onresize=fit
// Build a reusable pool, so playing longer doesn't keep allocating geometry.
const ring=(g,c,r)=>obj(g,new T.TorusGeometry(r,.09,8,36),c,0,0,0)
const items=N([1,2,4,2,1][w],j=>{
 const g=group(arena)
 if(!w){star(g,0,0,0,.48);ring(g,white,.64)}
 if(w===1){ring(g,gold,.94);star(g,0,0,0,.31,white)}
 if(w===2){
  ball(g,[0x6656d2,0x127cbb,0xc25199,0x008a93][j],0,0,0,.59)
  ball(g,white,0,0,.23,.42);ball(g,white,-.32,.33,.41,.1)
  ring(g,white,.59)
 }
 if(w===3){
  for(const side of [-1,1]){
   box(g,ink,side*1.08,0,0,.07,1.25,.07)
   box(g,pink,side*1.32,.44,0,.52,.36,.08)
  }
  star(g,0,0,0,.32)
 }
 if(w===4){ball(g,green,0,0,0,.94,.49,.17);ring(g,0xffeb73,.93).scale.y=.56;flower(g,0,.14,.25,pink)}
 return g
})
if(!w){
 box(arena,base,0,-9.25,-.6,38,14,.6)
 box(arena,land,0,-2.49,-.5,38,.3,.7)
}
if(w===3){
 box(arena,0xc6e7ff,0,0,-1,38,28,.1)
 for(const s of [-1,1])box(pet,blue,s*.47,-.04,0,.28,.16,1.65).rotation.x=.5
}
// Background silhouettes and foreground landmarks move at different speeds.
const scenery=group(arena)
if(w<2)ball(scenery,0xffdf76,2.32,2.66,-10,1.04,1.04,.15)
if(w===0||w===1||w===2||w===4){
 for(let i=-6;i<=6;i++){
  const x=i*1.1,h=.9+rand()*1.65
  if(!w){
   cone(scenery,0x8f9bc7,x,-2.42,-6,1.6,h*2)
   cone(scenery,white,x,-2.42+h*.75,-6,.425,h*.51)
   ball(scenery,0x469883,x,-2.65,-3,1.1,h*.35,.43)
  }else if(w===1){
   box(scenery,i%2?0xe97166:0xffb969,x,-4.6,-5,1.05,h,.76)
   cone(scenery,0xb12e57,x,-4.6+h/2,-5,.84,.65)
   for(const s of [-1,1])box(scenery,white,x+s*.21,-4.9+h/2,-4.58,.18,.29,.05)
  }else if(w===2){
   ball(scenery,0x206cab,x,-5.52,-4,1.8,h*.7,.54)
   for(const s of [-1,0,1])ball(scenery,i%2?0xff7782:0x36b499,x+s*.24,-4.55,-3,.12,h*.45,.15).rotation.z=-s*.32
  }else{
   ball(scenery,0x328b72,x,5.62,-5,1.35,h*.64,.56)
   ball(scenery,0x88cc56,x,5.94,-4,.84,h*.62,.58)
   ball(scenery,0x339878,x,-5.1,-4,1.22,h*.41,.58)
   if(i%2)flower(scenery,x,-4.36,-3,0xff89b7)
  }
 }
}
if(w===3){
 for(const side of [-1,1])for(let i=0;i<9;i++){
  const x=side*(4.05+rand()*.55),y=i*1.55-6
  cone(scenery,0x146c75,x,y,-.55,.64,1.52)
  cone(scenery,white,x,y+.25,-.48,.5,1.15)
 }
}
const trail=N(18,j=>ball(arena,w===3?0x91c6ee:white,0,0,-.3,.07))
function positionItem(g,j,first){
 const y=rand()*4-2
 if(!w)g.position.set(3.5,-.24,0)
 if(w===1)g.position.set(first?3+j*4.8:5.4,y,0)
 if(w===2)g.position.set((j-1.5)*1.86,first?y:-3.5,0)
 if(w===3)g.position.set(rand()*4.4-2.2,first?2.6+j*4.9:5.4,0)
 if(w===4){
  const a=Math.atan2(-py,-px)+(rand()-.5)*1.7
  g.position.set(Math.max(-2.9,Math.min(2.9,px+3*cos(a))),Math.max(-2.45,Math.min(2.4,py+3*sin(a))),0)
  if(Math.hypot(g.position.x-px,g.position.y-py)<1.8)g.position.x=px>0?-2:2
 }
 g.visible=true;g.userData.scored=false
}
function meter(){$('stars').textContent='★ '+score+' / '+goal}
function startRound(){
 playing=true;won=paused=crown.visible=parade.visible=false
 score=elapsed=combo=aim=vy=0;hop=-1
 px=[-2.35,-2.3,0,0,0][w];py=[-2.34,0,-3.42,-2.4,-2][w]
 root.visible=false;arena.visible=true;arena.add(pet)
 pet.scale.setScalar([.57,.7,.57,.5,.69][w])
 document.body.classList.add('playing');clouds.forEach(c=>c.visible=w<2)
 $('mission').textContent=game;$('task').textContent=tip;$('worlds').textContent='Pause'
 items.forEach((g,j)=>positionItem(g,j,true));meter();fit()
}
function collect(g,j){
 combo++;score++;meter();ding(score%6)
 burst();bits.forEach((m,i)=>{m.position.copy(g.position);m.visible=!stopMotion&&i<16})
 if(score>=goal){
  playing=false;won=true;localStorage[key]='1'
  root.visible=crown.visible=true;arena.visible=false;root.add(pet);pet.scale.setScalar(1)
  document.body.classList.remove('playing');clouds.forEach(c=>c.visible=true)
  $('mission').textContent=reward;$('stars').textContent='★★★'
  $('task').textContent=friend+' collected all '+goal+' stars!'
  $('worlds').textContent='★ Stars';$('days').children[d-1].textContent='★ '+d
  $('actions').innerHTML='<button id="replay">Replay</button><a href="#'+(d%stops.length+1)+'">Next day →</a>'
  $('replay').onclick=startRound;fit();return
 }
 if(w===2||w===4)positionItem(g,j,false)
 else g.visible=false
 $('task').textContent=combo>=3?'Amazing! '+combo+' in a row':tip
}
function pause(){
 if(!playing||paused)return
 paused=true;$('goal').textContent=game;$('steps').textContent=tip
 $('resume').textContent='Resume';$('guide').showModal()
}
$('guide').onclose=()=>{paused=false;clock.getDelta()}
$('resume').onclick=()=>$('guide').close()
$('hint').onclick=()=>{$('goal').textContent=game;$('steps').textContent=tip;$('resume').textContent='Got it';$('guide').showModal()}
$('worlds').onclick=()=>playing?pause():book()
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing&&!paused)pause()})
function input(x,y){
 if(!playing||paused)return
 if(!w&&py<=-2.33)vy=7.8
 if(w===1)vy=4.2
 if(w===3)aim=Math.max(-3.35,Math.min(3.35,x))
 if(w===2||w===4){
  const j=items.findIndex(g=>g.visible&&Math.hypot(x-g.position.x,y-g.position.y)<Math.max(.93,24/scale))
  if(j<0)return
  if(w===2)collect(items[j],j)
  else if(hop<0){hop=0;fromX=px;fromY=py}
 }
}
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);input((e.clientX-cx)/scale,(cy-e.clientY)/scale)}
cv.onpointermove=e=>{if(w===3&&cv.hasPointerCapture(e.pointerId))input((e.clientX-cx)/scale,0)}
function advance(dt){
 elapsed+=dt
 if(!stopMotion)scenery.position.x=w<2?.54*sin(elapsed*.6):0
 const speed=1+Math.min(.45,(score+d-1)*.035)
 if(w<2){
  vy-=dt*(w?7:13);py+=vy*dt
  if(py< -2.34){py=-2.34;vy=0}
  if(py>2.1){py=2.1;vy=Math.min(0,vy)}
 }
 if(w===2)px=2*sin(elapsed)
 if(w===3)px+=(aim-px)*(1-Math.exp(-12*dt))
 if(w===4&&hop>=0){
  hop=Math.min(1,hop+dt*2.5)
  const g=items[0]
  px=fromX+(g.position.x-fromX)*hop;py=fromY+(g.position.y-fromY)*hop+.75*sin(Math.PI*hop)
  if(hop===1){hop=-1;collect(g,0)}
 }
 if(!playing)return
 for(const [j,g] of items.entries()){
  const p=g.position
  if(w<2)p.x-=dt*(w?2.05:2.95)*speed
  if(w===2){p.y+=dt*(.72+j*.09)*speed;p.x=(j-1.5)*1.86+.28*sin(elapsed*2+j)}
  if(w===3)p.y-=dt*2.3*speed
  if(w===4&&hop<0)g.scale.setScalar(1+.06*sin(t*4))
  if(g.visible&&((w<2&&Math.hypot(px-p.x,py+.55-p.y)<1)||(w===3&&Math.abs(px-p.x)<1&&Math.abs(py-p.y)<.55)))collect(g,j)
  if(!playing)return
  if(p.x< -4.5||p.y>4&&w===2||p.y< -4&&w===3){
   if(g.visible){combo=0;$('task').textContent=tip}
   positionItem(g,j,false)
  }
 }
 pet.position.set(px,py,.7);pet.rotation.y=w<2?.5:0
 pet.rotation.z=w===3?(px-aim)*.1:.06*sin(t*5)
 trail.forEach((m,j)=>{
  const f=(elapsed*.7+j/18)%1
  m.position.set(w===0?3.9-f*7.8:w===3?(j%2?3.62:-3.62):3.6*sin(j*32),w===0?-2.51:w===3?3.6-f*7.2:f*7.2-3.6,-.4)
 })
}
$('mission').textContent=friend+' · '+game;$('task').textContent=tip;meter()
$('actions').innerHTML='<button id="begin">Play with '+friend+' ▶</button>'
arena.visible=false
$('begin').onclick=startRound
function frame(){
 requestAnimationFrame(frame)
 const dt=Math.min(clock.getDelta(),.08)
 if(paused){renderer.render(scene,view);return}
 t+=dt
 if(playing)advance(dt)
 if(!playing){
  root.rotation.y=stopMotion?0:.09*sin(t)
  pet.position.set(0,.45+(won?.25*Math.abs(sin(t*4)):0),.45)
  pet.rotation.set(0,0,.04*sin(t*2))
  if(won&&!stopMotion)finale()
 }
 eyes.forEach(m=>m.scale.y=t%3.6<.14?.012:.126)
 if(tail)tail.rotation.z=sin(t*3)*.4
 bits.forEach(m=>{if(!m.visible)return;m.position.addScaledVector(m.userData.v,dt);m.userData.v.y-=10*dt;if(t-burstTime>1)m.visible=false})
 renderer.render(scene,playing?view:camera)
}
frame()
