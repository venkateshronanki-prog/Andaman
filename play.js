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
scarf=ball(pet,pink,0,1.11,0,.85,.16,.81);carrot=cone(pet,0xff7024,0,1.56,.84,.119,.43);carrot.rotation.x=1.57;hat=group(pet,0,2.04,0);ball(hat,0x6955cf,0,.13,0,.57,.5,.56);ball(hat,white,0,.63,0,.16);parts=[carrot,scarf,hat];parts.forEach(x=>x.visible=false)
}else{
ball(pet,0x80cf2d,0,.59,0,.8,.63,.61);ball(pet,0xfdf090,0,.48,.35,.59,.47,.35);ball(pet,0x81d137,0,1.19,0,.96,.55,.68)
for(let s of [-1,1]){ball(pet,0x81d137,s*.4,1.57,0,.36);ball(pet,0xfffee2,s*.36,1.55,.38,.26,.28,.22);ball(pet,green,s*.71,.25,.17,.37,.24,.41)}face(pet,1.47,.59)
}
const targets=[],labels=[['Left','Middle','Right'],['Left','Center','Right'],['Left','Top','Right'],['Carrot','Scarf','Hat'],['Pink','Gold','Mint']][w]
for(let j=0;j<3;j++){
let x=(j-1)*1.55,y=[.52,2.97,j===1?3.05:1.55,.73,.68][w],z=w===1||w===2?.9:1.61
let g=group(root,x,y,z);targets.push(g);g.userData.y=y
if(!w){cone(g,palette[j],0,0,0,.35,.54,.17);ball(g,gold,0,-.26,0,.14);ball(g,gold,0,.3,0,.1)}
if(w===1)star(g,0,0,0,.31)
if(w===2){let m=new T.MeshPhysicalMaterial({color:0x79ffff,transparent:true,opacity:.35,roughness:.1});put(g,new T.Mesh(new T.SphereGeometry(.46,24,18),m));ball(g,white,-.18,.23,.28,.08);ball(g,[0xff81ab,gold,0xedaaff][j],0,0,0,.23)}
if(w===3){if(!j)cone(g,0xff7117,0,0,0,.17,.68).rotation.z=-.7;else if(j===1)ball(g,pink,0,0,0,.41,.15,.31);else{ball(g,0x6955cf,0,0,0,.32);ball(g,white,0,.32,0,.12)}}
if(w===4)flower(g,0,0,0,palette[j])
}
const crown=group(pet,0,[2.28,1.55,1.98,2.83,2.07][w],.21);crown.visible=false
N(5,j=>{if(w===4)flower(crown,(j-2)*.3,0,0,palette[j]).scale.setScalar(.68);else star(crown,(j-2)*.28,.21-.08*Math.abs(j-2),0,j===2?.23:.15)})
const bits=N(45,i=>{let m=box(scene,palette[i%5],0,0,0,.09,.16,.05);m.visible=false;return m})
let t=0,bounce=-5,burstTime=-5,yaw=0,tilt=0,score=0,won=false,chosen=[],demo=false,lit=-1,step=0
const pattern=[d%3,(d+1+(d%2))%3,(d+2+(d%2))%3];if(w===4)pattern[2]=(pattern[1]+1)%3
const say=x=>$('task').textContent=x
function nextMove(){
 if(w===2||w===3)return d>1?(d+score)%3:labels.findIndex((_,j)=>!chosen.includes(j))
 return pattern[score]
}
function help(){
 const j=nextMove()
 $('gameName').textContent=name
 $('goal').textContent=quest
 $('steps').textContent=[
 'Find the bouncing bell. Tap the button below it to ring it. Follow the next bell.',
 'Move the kite to the spinning star. Tap Left, Center or Right to steer.',
 'Tap a bubble to free its pearl. You can also tap the matching button.',
 'Help Flurry get dressed. Tap a piece or its name to put it on.',
 'Watch three flowers light up. Tap their colours in the same order. Watch replays the pattern.'
 ][w]
 $('example').innerHTML=labels.map((l,k)=>'<span class="'+(k===j?'first':'')+'">'+l+'</span>').join('')
 $('begin').textContent=w===4?'Watch the flowers':'Start with '+labels[j]
 $('guide').showModal()
}
$('hint').onclick=help
$('begin').onclick=()=>{$('guide').close();yaw=tilt=0;if(w===4)showPattern();else update()}
function update(){
$('stars').textContent='★'.repeat(score)+'☆'.repeat(3-score)
if(won)return
say(['Ring '+labels[pattern[score]]+' next to call Momo.', 'Steer Pip’s kite to the glowing star.', 'Pop all three bubbles to find the pearls.', 'Tap a piece to dress Flurry.', 'Copy the flowers in the order they grow.'][w])
$('actions').innerHTML=labels.map((v,j)=>'<button data-j="'+j+'">'+(chosen.includes(j)?'✓ ':'')+v+'</button>').join('')
if((w===2||w===3)&&d>1)say((w===2?'Pop the ':'Find the ')+labels[(d+score)%3]+' next!');if(w===4)$('actions').innerHTML+='<button id="again">Watch</button>'
 const j=nextMove()
 const btn=$('actions').children[j]
 if(!demo&&btn){
 btn.classList.add('suggest')
 const v=labels[j]
 say(['Tap '+v+' to ring the bouncing bell.','Tap '+v+' to fly to the spinning star.','Tap '+v+' to pop the bubble.','Tap '+v+' to dress Flurry.','Tap '+v+' to copy the pattern.'][w])
 }
 chosen.forEach(i=>$('actions').children[i].disabled=true)
}
function showPattern(){
if(demo||won)return;demo=true;score=0;update();say('Watch carefully…')
pattern.forEach((v,j)=>{setTimeout(()=>{lit=v;ding(v);$('actions').children[v].classList.add('suggest');say((j+1)+' of 3 · '+labels[v])},j*850);setTimeout(()=>{lit=-1;$('actions').children[v].classList.remove('suggest')},j*850+620)})
setTimeout(()=>{demo=false;update()},2550)
}
function burst(){bounce=burstTime=t;bits.forEach(m=>{m.visible=true;m.position.set(0,1,.4);m.userData.v=new T.Vector3((Math.random()-.5)*8,2+Math.random()*5,(Math.random()-.5)*5)})}
function pick(j){
if(won||demo||chosen.includes(j))return
bounce=t;ding(j);if(w===1)kite.position.x=targets[j].position.x
if([0,1,4].includes(w)&&j!==pattern[score]){
if(w===4){score=0;update();say('Try again or tap Watch for a clue.')}
else say(w?'Aim for the spinning star!':'Try the '+labels[pattern[score]]+' bell.')
return}
if(w===3&&d>1&&j!==(d+score)%3){say('Find the '+labels[(d+score)%3]+' first!');return}
if(w===2&&d>1&&j!==(d+score)%3){say('Look for the '+labels[(d+score)%3]+' bubble!');return}
if(w===2||w===3){chosen.push(j);targets[j].visible=false;if(w===3)parts[j].visible=true}
score++;burst();update()
if(score===3){
won=true;$('hint').hidden=true;$('hint').style.display='none';localStorage[key]='1';crown.visible=true;[2,3,4,5].forEach((j,k)=>setTimeout(()=>ding(j),k*140))
$('mission').textContent=reward+'!';say(['Lanterns over '+stops[d-1]+'!','A whole sky of kites!','The rainbow fish have arrived!','A snowflake parade for Flurry!','The fireflies are dancing!'][w])
$('actions').innerHTML='<button onclick="location.reload()">Replay</button><a href="'+(url(w,d===stops.length?1:d+1))+'">'+(d===stops.length?'Day one':'Next day')+' →</a>'
$('days').children[d-1].textContent='★ '+d
}}
$('actions').onclick=e=>{if(e.target.id==='again')showPattern();else if(e.target.dataset.j!=null)pick(+e.target.dataset.j)}
update()
if(!localStorage['intro-v2-'+w]){help();$('guide').addEventListener('close',()=>localStorage['intro-v2-'+w]='1',{once:true})}
else if(w===4)showPattern()
const cv=renderer.domElement,ray=new T.Raycaster()
let down=null
cv.onpointerdown=e=>{down=[e.clientX,e.clientY,yaw,tilt];cv.setPointerCapture(e.pointerId)}
cv.onpointermove=e=>{if(down){yaw=down[2]+(e.clientX-down[0])*.012;tilt=Math.max(-.2,Math.min(.42,down[3]+(e.clientY-down[1])*.004))}}
cv.onpointerup=e=>{if(!down)return;let click=Math.hypot(e.clientX-down[0],e.clientY-down[1])<10;down=null;if(!click)return
ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
let j=targets.findIndex(g=>g.visible&&ray.intersectObject(g,true).length)
if(j>=0)pick(j);else if(ray.intersectObject(pet,true).length){burst();ding(4);if(!won){say(friend+' says hello!');setTimeout(()=>{if(!won&&!demo)update()},1200)}}else yaw=0}
cv.onpointercancel=()=>down=null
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

function frame(){
requestAnimationFrame(frame)
let dt=Math.min(clock.getDelta(),.06);t+=dt
root.rotation.y=yaw+.065*sin(t);root.rotation.x=tilt;root.position.y=-.45+.055*sin(t*1.6)
pet.position.y=.45+(w===2?.23+.14*sin(t*2):0)+(won?.45*Math.abs(sin(t*4)):Math.max(0,1-(t-bounce)*1.7)*.7)
pet.rotation.z=sin(t*(won?7:2))*(won?.18:.036);pet.rotation.y=won?Math.max(0,1-(t-burstTime)/1.4)*6.28:0
eyes.forEach(m=>m.scale.y=t%3.6<.14?.012:.126)
if(tail)tail.rotation.z=sin(t*3)*.4
if(kite){kite.rotation.z=.23*sin(t*2);kite.position.y=2.41+.12*sin(t*3)}
targets.forEach((g,j)=>{let glow=!won&&((w===0||w===1)&&pattern[score]===j||w===4&&lit===j||[2,3].includes(w)&&nextMove()===j)
g.scale.setScalar(glow?1.35+.16*sin(t*7):1);g.position.y=g.userData.y+(glow?.27:0)+.08*sin(t*2+j);g.rotation.z=sin(t*3+j)*(glow?.38:.08);if(w===1)g.rotation.y=glow?t*3:0})
clouds.forEach((g,i)=>g.position.x+=.09*dt*sin(t*.32+i))
flakes.forEach((m,i)=>{m.position.y+=(w===3?-.65:.32)*dt;if(Math.abs(m.position.y)>5)m.position.y*=-.99;m.position.x+=sin(t+i)*dt*.12})
bits.forEach(m=>{if(!m.visible)return;m.position.addScaledVector(m.userData.v,dt);m.userData.v.y-=10*dt;m.rotation.x+=dt*6;m.rotation.z+=dt*4;if(t-burstTime>1.8)m.visible=false})
if(won)finale();renderer.render(scene,camera)}
frame()
