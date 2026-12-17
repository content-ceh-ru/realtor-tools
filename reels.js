'use strict'
const clips=window.CEH_REELS
const city=id('city'),segment=id('segment'),order=id('order')
const bookmarkKey='ceh-realtor:saved'
let saved=new Set()
try {const data=JSON.parse(localStorage.getItem(bookmarkKey)||'[]');if(Array.isArray(data))saved=new Set(data)} catch {}
for (const [field,name] of [[city,'city'],[segment,'category']]){
  for(const option of [...new Set(clips.map(c=>c[name]))].sort((a,b)=>a.localeCompare(b,'ru')))
    field.add(new Option(option==='Любой город'?'Без привязки к городу':option,option))
  field.onchange=draw
}
order.onchange=draw
function bookmark(btn,clip){
  const active=saved.has(clip.id)
  btn.setAttribute('aria-pressed',String(active))
  btn.title=active?'Убрать из сохранённых':'Сохранить идею'
  btn.setAttribute('aria-label',btn.title+' · '+clip.title)
}
function card(c){
  const el=document.createElement('article')
  el.className='clip paper'
  const link=(u,text)=>'<a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+text+' ↗</a>'
  el.innerHTML='<div class="spread"><div class="row"><span class="kpi">'+esc(c.category)+'</span><span class="views" title="Просмотры">▶ '+fmt(c.views)+'</span></div><button class="book"><svg width="16" height="19" viewBox="0 0 16 19" stroke="currentColor" fill="none" stroke-width="1.6" aria-hidden="true"><path d="M2 2h12v15l-6-4-6 4Z"/></svg></button></div>'+
    '<h2>'+esc(c.title)+'</h2><p class="meta">'+esc(c.author)+' · '+esc(c.city)+'</p>'+
    '<details><summary>Разбор и идея для съёмки</summary><p><b>Разбор '+esc(c.evidence)+'.</b> '+esc(c.observation)+'</p><p>'+esc(c.mechanism)+'</p><div class="note"><strong>«'+esc(c.hook)+'»</strong><p>'+esc(c.shot)+'</p><p>'+esc(c.cta)+'</p></div><p>Это идея для вашего видео. Проверьте детали на своём объекте.</p><button class="secondary">Скопировать идею</button></details>'+
    '<div class="links">'+link(c.url,'Смотреть Reels')+(c.url===c.source?'':link(c.source,'Источник просмотров'))+'</div>'
  const btn=el.querySelector('.book')
  bookmark(btn,c)
  btn.onclick=()=>{
    if(saved.has(c.id)){saved.delete(c.id)}else{saved.add(c.id);countAction('save')}
    try{localStorage.setItem(bookmarkKey,JSON.stringify([...saved]))}catch{ id('count').textContent='Идея сохранена только до обновления страницы' }
    if(order.value==='picks')draw()
    else bookmark(btn,c)
  }
  const details=el.querySelector('details')
  details.ontoggle=()=>{if(details.open)countAction('open')}
  el.querySelectorAll('.links a').forEach(a=>a.addEventListener('click',()=>countAction('source')))
  const copy=el.querySelector('.secondary')
  copy.onclick=()=>copyText([c.hook,c.shot,c.cta,'Пример для адаптации. Сверьте факты перед записью.'].join('\n\n'),copy)
  return el
}
function draw(){
  const items=clips.filter(c=>(!city.value||city.value===c.city)&&(!segment.value||segment.value===c.category)&&(order.value!=='picks'||saved.has(c.id))).sort((a,b)=>b.views-a.views)
  id('clips').replaceChildren(...items.map(card))
  id('count').textContent='Показано '+items.length+' из '+clips.length
  if(!items.length)id('clips').innerHTML='<div class="paper pad wide">'+(order.value==='picks'&&!saved.size?'Нажмите на закладку рядом с роликом, чтобы сохранить его в этом браузере.':'Такого сочетания пока нет. Попробуйте другой город или направление.')+'</div>'
}
id('reset').onclick=()=>{city.value='';segment.value='';order.value='views';draw()}
draw()
