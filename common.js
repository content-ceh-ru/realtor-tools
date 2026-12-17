'use strict'
const id = key => document.getElementById(key)
const view = document.body.dataset.page
const code = {index:'h',avatar:'a',calculator:'c',reels:'r'}[view]
const fmt = n => new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n)
const trial = location.hash === '#log-test'
const officialTools = location.origin === 'https://content-ceh-ru.github.io' && location.pathname.startsWith('/realtor-tools/')
function countAction(name) {
  if (!officialTools) return
  const avatarEvent = code==='a' && /^f_(?:(?:start|show1|ok1|show2|ok2|done|seen|err)_(?:demo|photo)|(?:site|next)_(?:popup|header|footer))_(?:[0-9]|[1-8][0-9]|90|x)$/.test(name)
  if (!avatarEvent && !['view','ready','save','share','copy','open','brief','bot','fail','source'].includes(name)) return
  try {
    return fetch('https://sales.content-ceh.ru/realtor-tools/event?event='+(trial?'test_':'')+code+'_'+name,{
      method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',keepalive:true
    }).then(response=>response.ok,()=>false)
  } catch {}
}
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const dialog = id('popup')
id('close').onclick=()=>dialog.close()
dialog.addEventListener('click',e=>{ if(e.target===dialog){
  const r=dialog.getBoundingClientRect()
  if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)dialog.close()
}})
function popup(markup){
  id('inside').innerHTML=markup
  dialog.setAttribute('aria-labelledby','popTitle')
  dialog.showModal()
}
const avatarPrivacy = code==='a' ? '<p>Для подсчёта повторов браузер запоминает день последнего действия. В код события входят его тип, режим примерки или место ссылки и число дней с прошлого такого действия (до 90). Постоянный идентификатор посетителя не передаётся.</p>' : ''
id('privacy').onclick=()=>popup('<h2 id="popTitle">О данных</h2><p>Расчёты, фотография и готовое видео остаются у вас. Избранные сюжеты сохраняются в этом браузере. Нажмите на значок закладки ещё раз, чтобы убрать сюжет из избранного.</p><p>Для подсчёта использования сервисы передают в журнал «Контент-цеха» время события и код действия без ответов, контактов и файлов. Страницы размещены на GitHub Pages.</p>'+avatarPrivacy+'<p>Обращение в Telegram добровольное. При переходе к боту в ссылку попадут код сервиса и четыре выбранные категории. Если вы начнёте диалог, «Контент-цех» получит ваш профиль Telegram и ответы для обработки обращения. Телефон можно пропустить.</p>')
async function copyText(value,button){
  const old=button.textContent
  try{ await navigator.clipboard.writeText(value); button.textContent='Скопировано';countAction('copy');setTimeout(()=>button.textContent=old,2200) }
  catch {
    const ta=document.createElement('textarea')
    ta.value=value;ta.readOnly=true;ta.rows=5;ta.style.width='100%';ta.setAttribute('aria-label','Текст для копирования')
    button.replaceWith(ta);ta.select()
  }
}
const choices=[
 ['Как вы работаете?', ['Самостоятельно','В агентстве'],'st'],
 ['Сколько объектов в работе?', ['1–5','6–15','16–30','31+'],'abcd'],
 ['Сколько видео хотите в месяц?', ['1–9','10–19','20–30','31+'],'abcd'],
 ['Ваше направление', ['Новостройки','Вторичка','Загородные дома','Элитная','Инвестиции','Разные сегменты'],'abcdef']
]
function brief(){
  countAction('brief')
  const labels={a:'аватар для обзоров',c:'стратегию по заявкам',r:'серию роликов'}
  const fields=choices.map(([name,options,codes],i)=>'<label>'+name+'<select name="p'+i+'" required><option value="">Выберите</option>'+options.map((o,j)=>'<option value="'+codes[j]+'">'+o+'</option>').join('')+'</select></label>').join('')
  popup('<h2 id="popTitle">Обсудить '+labels[code]+'</h2><p>Через бота можно запросить консультацию команды «Контент-цеха».</p><form id="brief"><div class="pair">'+fields+'</div><label class="check"><input type="checkbox" required><span>Хочу передать эти ответы и название сервиса в Telegram для обработки моей заявки в «Контент-цехе».</span></label><button class="primary full">Перейти в Telegram ↗</button><p class="hint">Нажмите «Старт» в боте. Если уже общались с нами, продолжите текущий диалог. Фото, видео и расчёты в заявку не попадут.</p></form>')
  const form=id('brief')
  const preset=id('segment')?.value
  if (preset) form.elements.p3.value='abcdef'[choices[3][1].indexOf(preset)]||'f'
  form.onsubmit=e=>{
    e.preventDefault()
    const values=choices.map(([,options,keys],i)=>form.elements['p'+i].value)
    if(values.some((v,i)=>!v||!choices[i][2].includes(v)))return
    const payload=['rt',code,...values].join('_')
    const message='Здравствуйте! Хочу обсудить '+labels[code]+'. '+choices.map(([q,o,c],i)=>q+' '+o[c.indexOf(values[i])]).join('. ')+'.'
    const link='https://t.me/Content_diller_bot?start='+payload
    countAction('bot')
    id('inside').innerHTML='<h2 id="popTitle">Продолжите в Telegram</h2><p>Если это ваш первый визит, нажмите «Старт» в боте и ответьте на вопросы.</p><p>Если диалог уже есть, можно отправить текст ниже в текущий чат.</p><p class="note">'+esc(message)+'</p><div class="row"><button class="secondary" id="copyBrief">Скопировать</button><a class="primary" rel="noopener noreferrer" target="_blank" href="'+link+'">Открыть бота ↗</a></div>'
    id('copyBrief').onclick=()=>copyText(message,id('copyBrief'))
    if(!trial)window.open(link,'_blank','noopener,noreferrer')
  }
}
document.addEventListener('click',e=>{if(e.target.closest('[data-brief]'))brief()})
countAction('view')
