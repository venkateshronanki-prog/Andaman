window.TripArt=(()=>{
const colors=[['#103e44','#f88a61','#ffdb88','#bb5140'],['#76263a','#ffb54b','#ffe095','#d95439'],['#141e50','#474bae','#f9acc4','#25286c'],['#103652','#75c1d3','#fff6cf','#467da6'],['#173f35','#e9bf65','#fff6cf','#689154']]
function world(id,m){
 const k=m?.design?.skin||m?.heroScene
 return ({rangoli:1,kites:1,ship:2,neon:2,monastery:0,frost:3,snow:3,atlas:4})[k]??({'trip-27a':1,'trip-27b':2,'trip-27c':0,'trip-27d':3})[id]??4
}
const cache=[]
function art(i){
if(cache[i])return cache[i]
let [dark,sky,sun,mid]=colors[i],s=43,R=()=> (s=s*16807%2147483647)/2147483647,N=(n,f)=>Array.from({length:n},(_,k)=>f(k)).join(''),P=(d,c)=>'<path fill="'+c+'" d="M'+d+'"/>',rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>'
let a=rect(0,0,1200,460,sky)+'<circle cx="877" cy="133" r="105" fill="'+sun+'"/>'
a+=N(35,k=>rect(R()*1200,R()*175,R()*185,1+R()*4,sun+'66'))
if(i==2){
a+=N(100,k=>rect(R()*1200,R()*200,2,2,'white'))+rect(0,225,1200,240,mid)+N(150,k=>rect(830+R()*145-70,R()*230+225,R()*84,2,sun+'99'))
a+=P('660 218H1050L989 270H697Z',dark)+N(5,k=>rect(690+k*19,200-k*18,310-k*38,15,'#fff0d9')+N(16,j=>rect(698+k*19+j*(18-k*2),204-k*18,7,6,mid)))+rect(808,91,37,35,'#f65a47')
}else{
for(let k=0;k<3;k++){
let y=160+k*78,c=[mid,dark+'bc',dark][k]
for(let x=-80;x<1300;x+=163){
let h=y-R()*130,b=y+94
a+=P(x+' '+b+'l66 '+(h-b+34)+' 13 -6 31 -28 44 57 17 4 75 '+(b-h-61)+'V480H'+x+'Z',c)
if(k==0||i==3)a+=P((x+110)+' '+h+'l44 57 -34 -23 -10 24 -6 -28 -61 64 23 -60 13 -6Z',i==3?'#eef8f3':sun)
}}
if(i==0){
a+=P('530 460L724 274 873 203 1030 260 1200 395V460Z','#612f30')
for(let [x,y,w] of [[741,205,238],[851,145,124],[775,172,79],[823,97,95],[702,255,107],[933,232,91],[795,288,148]]){
a+=rect(x,y,w,70,'#ffe5b2')+rect(x+w*.68,y,w*.32,70,'#dc8750')+rect(x-5,y,w+10,14,'#a22c25')+rect(x-9,y-5,w+18,6,'#392731')+N(Math.floor(w/22),j=>rect(x+9+j*21,y+25,9,17,'#3b2426'))
}
a+=P('802 92Q860 80 870 54Q880 80 937 92Z','#7b2824')+rect(868,39,4,28,'#733428')
}
if(i==1)a+=N(12,k=>'<g transform="translate('+(624+R()*490)+' '+(34+R()*178)+') rotate('+(-45+R()*75)+') scale('+(k?R()+.35:1.5)+')"><path d="M0 35q-45 40 0 80t-40 75" stroke="white" fill="none"/>'+P('0 -39L36 0 0 39 -36 0Z',[dark,'#ff5035','#007372'][k%3])+P('0 -39L0 39 -36 0Z','#ffefd1aa')+'</g>')
}
if(i==3||i==4)a+=N(60,k=>{let x=R()*1200,h=100+R()*190;return P(x+' '+(460-h)+'l-35 '+h+'h70Z',dark)+P(x+' '+(460-h)+'l-19 85 19 -22 15 19Z',i==3?'#daeff1':'#428560')})
if(i==0)a+=N(27,j=>'<g transform="translate('+(600+j*24)+' '+(22+104*Math.sin(j*.127))+') rotate('+(30*Math.cos(j*.127))+')">'+rect(0,0,26,2,dark)+P('0 0h21l-4 28 -19 -2Z',['#b42728','#fcb52d','#006d73','#fff0cb','#234974'][j%5])+'</g>')
// One reusable image per destination. Avoid per-frame turbulence and hundreds of live SVG nodes.
const source='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="460">'+a+'</svg>'
return cache[i]='<svg aria-hidden="true" viewBox="0 0 1200 460" preserveAspectRatio="xMaxYMid slice"><image width="1200" height="460" href="data:image/svg+xml,'+encodeURIComponent(source)+'"/></svg>'
}

return {art,colors,world}
})();
