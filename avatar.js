'use strict'
const feed=id('scene'), player=id('movie'), photo=id('portrait'), track=id('track'), rights=id('rights')
const state=id('state'), renderButton=id('render')
let stillURL='', videoURL='', fileOut, working=false
let run=null
const measureAvatar=typeof officialTools!=='undefined'&&officialTools
// Keep the last Moscow day per action on this device, never a visitor ID.
// A gap greater than the day offset in a report marks the first occurrence in that period.
function logAvatar(action,detail=run?.mode){
  if(!measureAvatar||!detail)return
  const key=(trial?'ceh-test:':'ceh:')+'avatar:day:'+action
  const today=Math.floor((Date.now()+3*3600000)/86400000)
  let gap='x',prev
  try{
    prev=localStorage.getItem(key)
    const last=Number(prev)
    localStorage.setItem(key,String(today))
    gap=Number.isInteger(last)&&last>0&&last<=today?Math.min(90,today-last):90
  }catch{}
  countAction('f_'+action+'_'+detail+'_'+gap)?.then(ok=>{
    if(ok||gap==='x'||gap===0)return
    try{
      if(localStorage.getItem(key)!==String(today))return
      if(prev===null)localStorage.removeItem(key)
      else localStorage.setItem(key,prev)
    }catch{}
  })
}
function logVisible(){
  if(!measureAvatar||!run||document.hidden)return
  if(dialog.open){
    if(run.step&&id('demoOK')&&run.shown!==run.step){
      run.shown=run.step
      logAvatar('show'+run.step)
    }
    return
  }
  if(!run.done||run.seen||player.hidden||player.readyState<2||player.error)return
  const box=player.getBoundingClientRect()
  if(!box.width||!box.height||Math.min(innerWidth,box.right)-Math.max(0,box.left)<box.width*.25||
    Math.min(innerHeight,box.bottom)-Math.max(0,box.top)<box.height*.25)return
  run.seen=true
  logAvatar('seen')
}
function logSiteClick(e){
  if(e.defaultPrevented||(e.type==='auxclick'&&e.button!==1))return
  const link=e.target.closest('a[href]')
  if(!link||link.origin!=='https://content-ceh.ru')return
  const place=link.closest('dialog')?'popup':link.closest('header')?'header':'footer'
  if(trial)e.preventDefault()
  logAvatar('site',place)
  if(run&&!run.followed){
    run.followed=true
    logAvatar('next',place)
  }
}
if(measureAvatar){
  document.addEventListener('click',logSiteClick)
  document.addEventListener('auxclick',logSiteClick)
  document.addEventListener('visibilitychange',logVisible)
  dialog.addEventListener('close',logVisible)
  player.addEventListener('loadeddata',logVisible)
  player.addEventListener('playing',logVisible)
  if(window.IntersectionObserver)new IntersectionObserver(logVisible,{threshold:[0,.25,.5]}).observe(player)
  else window.addEventListener('scroll',logVisible,{passive:true})
}
const show=key=>{ for (const k of ['empty','scene','movie','still'])id(k).hidden=k!==key }
const choose=()=>window.CEH_VOICES[track.selectedIndex]
for (const clip of window.CEH_VOICES) track.add(new Option(clip.title+' · '+clip.voice,clip.id))
function invalidate(){
  run=null
  player.pause();player.removeAttribute('src');player.load()
  if(videoURL)URL.revokeObjectURL(videoURL)
  videoURL=''; fileOut=null; id('saveRow').hidden=true;id('save').removeAttribute('href')
  show(stillURL?'still':'empty')
  id('script').textContent=choose().lines.map(line=>line[2]).join(' ')
  state.textContent='До показа ролика около '+Math.ceil(choose().duration*2)+' с. При первом запуске понадобится время на загрузку модели (14 МБ).'
  renderButton.textContent=stillURL?'Создать видео':'Посмотреть на виртуальном ведущем'
  rights.closest('label').hidden=!stillURL
  id('filename').textContent=stillURL?'Выбрать другое фото':'Выбрать свой портрет'
  id('forget').hidden=!stillURL
}
track.onchange=invalidate
function clearPhoto(){
  if(stillURL) URL.revokeObjectURL(stillURL)
  stillURL='';id('still').removeAttribute('src');photo.value='';rights.checked=false
  invalidate()
}
id('forget').onclick=clearPhoto
photo.onchange=()=>{
  const f=photo.files[0]
  if(!f)return
  clearPhoto()
  if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>12*1024*1024){
    state.textContent='Выберите JPG, PNG или WebP размером до 12 МБ.';return
  }
  stillURL=URL.createObjectURL(f)
  id('still').src=stillURL
  invalidate()
}
invalidate()
function captions(ctx,clip,t){
  const words=(clip.lines.find(l=>t>=l[0]&&t<l[1])||clip.lines.at(-1))[2].split(' ')
  const rows=['']
  ctx.font='800 35px Manrope, Arial, sans-serif'
  for(const w of words){
    const row=rows.at(-1)
    if(ctx.measureText(row+' '+w).width>440)rows.push(w)
    else rows[rows.length-1]=row?row+' '+w:w
  }
  ctx.textAlign='center';ctx.textBaseline='middle'
  function rect(x,y,w,h,color){
    ctx.fillStyle=color;ctx.beginPath()
    if(ctx.roundRect)ctx.roundRect(x,y,w,h,10)
    else ctx.rect(x,y,w,h)
    ctx.fill()
  }
  const y=750-rows.length*24
  rect(22,y-29,496,rows.length*45+13,'rgba(20,22,22,.92)')
  rows.forEach((s,i)=>{ctx.fillStyle=i===0?'#c1f42b':'#ffffff';ctx.fillText(s,270,y+45*i,452)})
  ctx.font='700 18px Manrope, Arial, sans-serif'
  rect(22,38,302,40,'rgba(20,22,22,.83)')
  ctx.fillStyle='#fff';ctx.fillText('КОНТЕНТ-ЦЕХ  /  ДЕМО ИИ',173,58,280)
  rect(22,907,496,5,'#ffffff99');rect(22,907,496*Math.min(1,t/clip.duration),5,'#b8f000')
}
function levels(buffer){
  const pcm=buffer.getChannelData(0),freq=buffer.sampleRate
  return sec=>{
    const pos=Math.floor((sec+.035)*freq);let amp=0,edges=0,n=0
    for(let i=Math.max(1,pos-800);i<pos+800&&i<pcm.length;i++){
      amp+=pcm[i]*pcm[i];edges+=+(pcm[i]*pcm[i-1]<0);n++
    }
    if(!n)return [0,0]
    const v=Math.min(1,Math.sqrt(amp/n)*6.2)
    return [v*Math.max(.25,1-2.5*edges/n),v*(.5+.5*Math.cos(sec*14))]
  }
}
const demoSteps=[
  `<h2 id="popTitle">Как устроено демо</h2>
   <p>Для демо мы взяли <strong>самые дешёвые инструменты</strong>. Здесь готовая озвучка, и губы могут двигаться не в такт речи.</p>
   <p class="note"><strong>В «Контент-цехе» мы вручную настраиваем голос и мимику</strong>, чтобы аватар выглядел и говорил один в один как вы.</p>`,
  `<h2 id="popTitle">Кейс «Контент-цеха»</h2>
   <p>По данным московского агентства недвижимости, за время проекта команда выпустила <strong>30 видео</strong> и продала <strong>19 объектов</strong>. Сколько сделок принесли ролики, неизвестно.</p>
   <p class="note"><strong>Пример финала ролика для риелтора</strong><br>«Напишите „ПАРК“, и я подберу три квартиры у парка под ваш бюджет».</p>
   <p><a href="https://content-ceh.ru/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=tools_avatar&amp;utm_content=before_demo" target="_blank" rel="noopener">Как работает Контент-цех&nbsp;↗</a></p>`
]
function closeDemoStep(){
  if(dialog.open&&id('demoOK'))dialog.close()
}
function openDemoStep(index){
  closeDemoStep()
  if(dialog.open)return // Don't replace a consultation form the visitor is filling in.
  popup(`
    <div class="tag"><i></i>Сообщение ${index+1} из ${demoSteps.length}</div>
    ${demoSteps[index]}
    <p class="hint" id="demoStatus"></p>
    <div class="track target" aria-hidden="true"><span id="demoBar" style="width:0"></span></div>
    <button type="button" class="primary full" id="demoOK" autofocus>ОК</button>
  `)
  run.step=index+1
  logVisible()
  id('demoOK').onclick=()=>{
    if(!dialog.open||run?.step!==index+1)return
    logVisible()
    logAvatar('ok'+run.step)
    closeDemoStep()
  }
}
function demoProgress(text,fraction){
  if(state.textContent!==text)state.textContent=text
  if(!dialog.open||!id('demoOK'))return
  const status=id('demoStatus')
  if(status.textContent!==text)status.textContent=text
  id('demoBar').style.width=Math.round(100*fraction)+'%'
}
// The second message gets the same amount of time as the actual render.
// Work from a deadline so dismissing a message or throttling timers doesn't reset it.
async function waitForPreview(started,recorded){
  const duration=recorded-started
  const deadline=recorded+duration
  openDemoStep(1)
  for(let left=deadline-performance.now();left>0;left=deadline-performance.now()){
    demoProgress('До показа видео · '+Math.ceil(left/1000)+' с',1-left/duration)
    await new Promise(resolve=>setTimeout(resolve,Math.min(150,left)))
  }
  closeDemoStep()
}
async function animate(rig,ac,buffer,clip){
  const ctx=feed.getContext('2d',{alpha:false})
  const dest=ac.createMediaStreamDestination(), source=ac.createBufferSource()
  source.buffer=buffer;source.connect(dest)
  const type=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/webm;codecs=vp8,opus','video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
  if(!type)throw Error('В этом браузере нет записи видео. Попробуйте свежую версию Chrome или Safari.')
  const stream=feed.captureStream(25)
  stream.addTrack(dest.stream.getAudioTracks()[0])
  const rec=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:2100000,audioBitsPerSecond:96000})
  const chunks=[], meter=levels(buffer)
  let jaw=0,frameID,timer
  const finish=new Promise((resolve,reject)=>{
    rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
    rec.onstop=()=>resolve(new Blob(chunks,{type:type.split(';')[0]}))
    rec.onerror=()=>reject(Error('Ошибка записи. Повторите в другой вкладке.'))
    timer=setTimeout(()=>reject(Error('Запись прервана. Оставьте вкладку открытой до конца ролика.')),35000)
  })
  const start=ac.currentTime+.12
  function frame(){
    const t=Math.max(0,ac.currentTime-start)
    const [level,round]=meter(t)
    jaw=.39*jaw+.61*level
    rig.frame(ctx,t,jaw,round)
    captions(ctx,clip,t)
    const fraction=Math.min(1,t/clip.duration)
    demoProgress('Запись ролика · '+Math.round(fraction*100)+'%. Оставьте вкладку открытой.',fraction)
    if(t<clip.duration+.05)frameID=requestAnimationFrame(frame)
  }
  try{
    frame();rec.start();source.start(start)
    source.onended=()=>{if(rec.state==='recording')rec.stop()}
    const file=await finish
    if(file.size<8000)throw Error('Запись не завершена. Попробуйте ещё раз.')
    return file
  }finally{
    clearTimeout(timer);cancelAnimationFrame(frameID)
    if(rec.state==='recording')rec.stop()
    stream.getTracks().forEach(t=>t.stop());source.disconnect()
  }
}
async function render(){
  if(working)return
  if(stillURL&&!rights.checked){state.textContent='Подтвердите, что это ваш портрет и вы хотите создать демо.';rights.focus();return}
  if(!window.MediaRecorder||!window.AudioContext||!feed.captureStream){
    state.textContent='Встроенный браузер не поддерживает запись. Откройте страницу в Chrome, Edge или Safari.';return
  }
  const started=performance.now()
  invalidate()
  const sample=!stillURL
  run={mode:sample?'demo':'photo'}
  logAvatar('start')
  const controls=[track,renderButton,photo,rights,id('forget')]
  working=true;controls.forEach(c=>c.disabled=true)
  let ac, puppet
  try{
    const clip=choose()
    ac=new AudioContext()
    if(matchMedia('(max-width:790px)').matches)state.scrollIntoView({block:'center'})
    openDemoStep(0)
    demoProgress('Загружаем модель лица и демонстрационный голос…',0)
    await ac.resume()
    const image=new Image()
    image.src=stillURL||'presenter.png'
    const [engine,buf]=await Promise.all([import('./face.mjs'),fetch(clip.id+'.wav').then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b)),image.decode(),document.fonts.ready])
    const ratio=Math.min(1,1350/Math.max(image.width,image.height))
    const src=document.createElement('canvas')
    src.width=Math.round(image.width*ratio);src.height=Math.round(image.height*ratio)
    src.getContext('2d').drawImage(image,0,0,src.width,src.height)
    const points=await engine.locate(src)
    puppet=engine.rig(src,points)
    await ac.resume()
    const blob=await animate(puppet,ac,buf,clip)
    const recorded=performance.now()
    puppet.dispose();puppet=null
    ac.close().catch(()=>{});ac=null
    await waitForPreview(started,recorded)
    const filename='ceh-'+clip.id+(blob.type.includes('mp4')?'.mp4':'.webm')
    fileOut=new File([blob],filename,{type:blob.type})
    videoURL=URL.createObjectURL(blob)
    player.src=videoURL
    player.load()
    id('save').href=videoURL;id('save').download=filename
    id('saveRow').hidden=false
    id('share').hidden=!(navigator.canShare&&navigator.canShare({files:[fileOut]}))
    show('movie')
    run.done=true
    logAvatar('done')
    logVisible()
    if(!dialog.open&&matchMedia('(max-width:790px)').matches)player.scrollIntoView({block:'center'})
    if(!sample)countAction('ready')
    else countAction('open')
    state.textContent='Видео готово. Включите звук в плеере и посмотрите результат. В демо движение губ приблизительное.'
    renderButton.textContent='Собрать ещё раз'
    player.muted=false
    if(!document.hidden&&!dialog.open)player.play().catch(()=>{})
  }catch(err){
    logAvatar('err')
    countAction('fail')
    state.textContent=/[а-яё]/i.test(err.message)?err.message:'Не получилось собрать видео. Проверьте сеть, разрешение фото и поддержку WebGL в браузере.'
    show(stillURL?'still':'empty')
  }finally{
    closeDemoStep()
    puppet?.dispose()
    ac?.close().catch(()=>{})
    working=false;controls.forEach(c=>c.disabled=false)
  }
}
renderButton.onclick=render
id('save').onclick=()=>countAction('save')
id('share').onclick=async()=>{
  try{await navigator.share({files:[fileOut]});countAction('share')}
  catch(err){if(err.name!=='AbortError')state.textContent='Скачайте файл, чтобы отправить его вручную.'}
}
