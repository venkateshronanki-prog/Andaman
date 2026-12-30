/* Shared navigation and preferences for the home and upcoming-trip screens. */
window.Studio=(()=>{
 const root=document.documentElement, home=root.dataset.page==='home'
 const active=()=>home||root.hasAttribute('data-planner')
 const paths={
  look:'M12 3a9 9 0 1 0 0 18c4 0-1-6 3-6h3c6 0 3-12-6-12ZM7 10h.1M11 7h.1M16 9h.1',
  sliders:'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h3m4 0h11M8 4h4v4H8zM14 10h4v4h-4zM6 16h4v4H6z',
  family:'M9 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8ZM2 21v-2a7 6 0 0 1 14 0v2M16 4a4 4 0 0 1 0 7m2 3q4 1 4 7',
  cloud:'M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13 1 4.5 4.5 0 1 1 0 9H6ZM9 13l3-3 3 3m-3-3v8',
  screen:'M8 2h8q3 0 3 3v14q0 3-3 3H8q-3 0-3-3V5q0-3 3-3ZM10 18h4',
  type:'M3 19l6-15 6 15M5 14h8M15 10h7M18.5 10v9',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  flight:'M3 12l7-3 1-6q1-2 2 0l1 6 7 3v2l-7-1v5l2 2H8l2-2v-5l-7 1z',
  guide:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  play:'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10',
  calendar:'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M8 15h3',
  photo:'M3 7h5l2-3h4l2 3h5v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 1 0 0 8Z',
  route:'M6 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm12 13a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM6 8v6q0 4 3 4t3-5V9q0-4 3-4t3 4v7',
  next:'M9 5l7 7-7 7',back:'M15 5l-7 7 7 7'
 }
 const icon=k=>`<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
 const options={
  layout:['Design',['poster','Posters'],['atlas','Atlas'],['ticket','Tickets'],['album','Album']],
  type:['Headings',['original','Default'],['serif','Serif'],['round','Rounded']],
  space:['Spacing',['cozy','Relaxed'],['tight','Compact']],
  motion:['Animation',['smooth','Smooth'],['spring','Spring'],['off','Off']],
  tint:['Accent',['auto','Theme'],['#f57551','Coral'],['#35bea6','Lagoon'],['#aa8dff','Iris'],['#f3bb41','Sun']]
 }
 function apply(){
  for(const [key,[,first]] of Object.entries(options))root.dataset[key]=MTP.get('design_'+key,first[0])
  const tint=root.dataset.tint
  root.style.setProperty('--highlight',tint==='auto'?'var(--m-acc,var(--tripink,#ee6d47))':tint)
 }
 function choices(){
  const presets=home?'':`<div class="options"><b>Trip palette</b><div class="choice palettes">${[['0','Destination'],['1','App theme']].map(([val,label])=>`<button data-palette="${val}" aria-pressed="${MTP.get('mt_uitrip','0')===val}">${label}</button>`).join('')}</div></div>`
  return presets+Object.entries(options).map(([key,[name,...items]])=>`<div class="options"><b>${name}</b><div class="choice ${key}">${items.map(([v,l])=>`<button type="button" data-option="${key}" data-val="${v}" aria-pressed="${root.dataset[key]===v}">${key==='layout'?`<i class="demo ${v}"><u></u><u></u><u></u></i>`:key==='tint'?`<i style="background:${v==='auto'?'linear-gradient(135deg,#fb955a,#36b5ac)':v}"></i>`:''}${l}</button>`).join('')}</div></div>`).join('')
 }
 function motion(){return !MTP.reduceMotion()&&root.dataset.motion!=='off'}
 function animate(el,reverse=false){
  if(!el||!motion()||!el.animate||el.matches('#mpane,#pane'))return
  el.animate([{opacity:.86,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:180,easing:'cubic-bezier(.2,.8,.2,1)'})
 }
 let current=null,route=null
 // The screen changes first; history is tidied afterwards and its echo is ignored.
 // (Waiting for the browser's history before reacting held taps back for up to a second on iPhone.)
 let quiet=0,quietTimer
 const leaving=false
 function release(){}
 function traverse(delta=-1){
  quiet++;clearTimeout(quietTimer);quietTimer=setTimeout(()=>{quiet=0},1200)
  history.go(delta)
 }
 function restoreDesign(){
  if(!active())return
  MTP.apply();apply()
  if(current?.body.isConnected){
   current.body.dispatchEvent(new Event('designrestore'))
   for(const input of current.body.querySelectorAll('[data-a11y]'))input.checked=MTP.get(input.dataset.a11y,'0')==='1'
   for(const button of current.body.querySelectorAll('button[data-fs]'))button.setAttribute('aria-pressed',String(button.dataset.fs===MTP.get('an_fs','m')))
   for(const b of current.body.querySelectorAll('[data-option],[data-palette]')){
    const selected=b.dataset.option?root.dataset[b.dataset.option]===b.dataset.val:b.dataset.palette===MTP.get('mt_uitrip','0')
    b.setAttribute('aria-pressed',String(selected))
   }
  }
 }
 addEventListener('pageshow',e=>{release();if(e.persisted)restoreDesign()})
 addEventListener('storage',e=>{if(/^(mt_(ui|th_|uitrip|big|lbl|hc|bold|rm|sp|rt)|design_|an_fs)/.test(e.key))restoreDesign()})
 function bindTabs(first,get,set){
  route={first,get,set}
  if(history.state?.prefs)history.replaceState({page:get(),secondary:history.state.secondary},'')
  else if(!history.state?.page)history.replaceState({page:get()},'')
 }
 function navigate(page){
  if(!route||current||!active()||page===route.get())return
  const {first,get}=route
  if(page===first&&history.state?.secondary){traverse();return}
  if(get()===first)history.pushState({page,secondary:true},'')
  else history.replaceState({page,secondary:history.state?.secondary},'')
 }
 function returnTab(){
  if(!route||current||route.get()===route.first)return false
  const sec=history.state?.secondary
  route.set(route.first);animate(document.querySelector(home?'#mpane':'#pane'),true)
  if(sec)traverse();else history.replaceState({page:route.first},'')
  return true
 }
 function setup(body,close,initial=''){
  const sheet=body.parentNode,head=sheet.querySelector('h2')
  sheet.classList.add('studio')
  const panels=[...body.querySelectorAll('[data-panel]')]
  const menu=document.createElement('div');menu.className='prefIndex'
  menu.innerHTML=panels.map(p=>`<button data-show="${p.dataset.panel}"><i>${icon(p.dataset.panel)}</i><span><b>${p.dataset.label}</b><small>${p.dataset.note}</small></span>${icon('next')}</button>`).join('')
  body.querySelector('.prefHub').append(menu)
  const upd=document.createElement('button');upd.className='prefUpd';upd.innerHTML=`<i>${icon('cloud')}</i><span><b>App updates</b><small>Check for a new version and install it</small></span>`;upd.onclick=()=>window.MTUpdate&&MTUpdate.check(true);menu.prepend(upd);const chk=document.createElement('button');chk.className='prefUpd';chk.innerHTML=`<i>${icon('type')}</i><span><b>Phone check</b><small>Fix empty space under the bottom bar</small></span>`;chk.onclick=()=>window.MTCheck&&MTCheck.open();upd.after(chk)
  const back=document.createElement('button');back.className='prefBack';back.setAttribute('aria-label','Back to settings');back.innerHTML=icon('back');head.before(back)
  function summary(){
   const c=MTP.cur(),ui=MTP.UI[c.ui]
   body.querySelector('.prefHero b').textContent=ui.name
   body.querySelector('.prefHero span').textContent=ui.themes[c.eff]+' · '+root.dataset.layout
  }
  if(home)body.addEventListener('designrestore',summary)
  const show=(id,reverse=false)=>{
   const selected=panels.find(p=>p.dataset.panel===id)
   body.querySelector('.prefHub').hidden=!!selected
   panels.forEach(p=>p.hidden=p!==selected)
   back.hidden=!selected;head.textContent=selected?.dataset.label||'Settings'
   body.dataset.section=selected?.dataset.panel||''
   if(home&&!selected)summary()
   body.scrollTop=0;animate(selected||menu,reverse)
  }
  current={body,close,show}
  if(!history.state?.prefs)history.pushState({...history.state,prefs:'menu'},'')
  show(initial)
  back.onclick=backSheet
  body.addEventListener('click',e=>{
   const b=e.target.closest('button')
   if(!b)return
   if(b.dataset.show){history.pushState({...history.state,prefs:b.dataset.show},'');show(b.dataset.show);back.focus({preventScroll:true})}
   if(b.getAttribute('aria-pressed')==='true')return
   if(b.dataset.palette){
    MTP.set('mt_uitrip',b.dataset.palette)
    b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))
   }
   if(b.dataset.option){
    MTP.set('design_'+b.dataset.option,b.dataset.val);apply()
    b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))
   }
  })
 }
 function backSheet(){
  if(!current)return
  if(current.body.dataset.section&&current.body.isConnected){
   current.show('',true);traverse()
  }else current.close()
 }
 function dismiss(){
  if(!current)return
  current=null
  if(history.state?.prefs){traverse(history.state.prefs==="menu"?-1:-2)}
 }
 addEventListener('popstate',e=>{
  resetSwipe()
  if(quiet>0){quiet--;return}
  if(!current){
   if(e.state?.prefs){history.replaceState({page:route?.get(),secondary:e.state.secondary},'');return}
   if(e.state?.page&&route&&e.state.page!==route.get()){
    route.set(e.state.page);animate(document.querySelector(home?'#mpane':'#pane'),true)
   }
   return
  }
  if(current.body.isConnected&&e.state?.prefs){current.show(e.state.prefs,true);return}
  const old=current;current=null;old.close()
 })
 let start
 document.addEventListener('touchstart',e=>{
  const t=e.touches[0];start=null
  if(!active()||e.touches.length!==1||e.target.closest('input,textarea,select,#atlas,.film,.chips,.viewer,.mshelf'))return
  const layer=e.target.closest('.studio')||(current&&!current.body.isConnected&&e.target.closest('.sheet'))
  if(layer||home&&t.clientX<32&&!e.target.closest('.mov'))start={x:t.clientX,y:t.clientY,layer,time:Date.now()}
 },{passive:true})
 function resetSwipe(){
  if(start?.layer){start.layer.style.translate='';start.layer.style.transition=''}
  start=null
 }
 document.addEventListener('touchmove',e=>{
  if(!start?.layer)return
  const t=e.touches[0],dx=t.clientX-start.x,dy=t.clientY-start.y
  if(Math.abs(dy)>28&&Math.abs(dy)>Math.abs(dx)){resetSwipe();return}
  if(dx>8&&dx>Math.abs(dy)*2&&e.cancelable)e.preventDefault()
  if(dx>8&&motion()){start.layer.style.transition='none';start.layer.style.translate=Math.min(62,dx*.32)+'px 0'}
 },{passive:false})
 document.addEventListener('touchcancel',resetSwipe)
 document.addEventListener('touchend',e=>{
  if(!start)return
  const {x,y,layer,time}=start;resetSwipe()
  const t=e.changedTouches[0],dx=t.clientX-x
  if(dx<76||Math.abs(t.clientY-y)>Math.min(60,dx*.48)||Date.now()-time>850)return
  if(layer&&current)backSheet()
  else if(home)returnTab()
 },{passive:true})
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&current?.body.isConnected){e.preventDefault();backSheet()}})
 document.addEventListener('click',e=>{
  if(!active())return
  const b=e.target.closest('button,a,summary,input[type=checkbox]')
  if(!b)return
  if(b.matches('[data-step]'))requestAnimationFrame(()=>animate(document.querySelector('.lead')))
 },true)
 if(home)apply()
 return {icon,setup,choices,apply,dismiss,bindTabs,navigate,returnTab}
})()
