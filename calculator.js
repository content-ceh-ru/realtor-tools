'use strict'
function forecast({leads,shows,deals,target,fee,rate}){
  if(![leads,shows,deals,target].every(Number.isSafeInteger)||leads<1||target<1||shows<0||deals<0)throw Error('Укажите целое количество обращений, показов и сделок.')
  if(shows>leads)throw Error('Укажите число заявок, дошедших до показа. Оно не может превышать число обращений.')
  if(deals>shows)throw Error('Сделок больше, чем заявок с показом. Проверьте данные за один период.')
  if(!deals&&!(rate>=0.01&&rate<=100))throw Error('Для прогноза с нуля укажите предполагаемый процент сделок.')
  const need=deals?Math.ceil(target*leads/deals):Math.ceil(target*10000/Math.round(rate*100))
  return {need, visits:deals?Math.ceil(target*shows/deals):null, gap:Math.max(0,need-leads),pct:deals?100*deals/leads:rate,commission:fee?target*fee:null, diff:fee?Math.max(0,target-deals)*fee:0}
}
const form=id('calc')
const result=id('result')
const formatPct=n=>n>0&&n<.01?'менее 0,01%':fmt(n)+'%'
function renderCalc(sample){
  const data=Object.fromEntries(['leads','shows','deals','target','fee','rate'].map(k=>[k,Number(id(k).value)]))
  let r
  try{r=forecast(data)}catch(e){id('error').textContent=e.message;result.hidden=true;return}
  id('error').textContent=''
  const max=Math.max(r.need,data.leads)
  const row=(label,n,cls='')=>'<div class="barline"><span>'+label+'</span><strong>'+fmt(n)+'</strong></div><div class="track '+cls+'"><span style="width:'+100*n/max+'%"></span></div>'
  const noun=n=>n%10===1&&n%100!==11?'заявку':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'заявки':'заявок'
  const diff=r.gap?'Дополнительно нужно '+fmt(r.gap)+' '+noun(r.gap)+' в месяц.':'По расчёту текущих обращений достаточно.'
  const show=r.visits===null?'Число показов можно будет рассчитать после первых сделок.':'До показа нужно довести '+fmt(r.visits)+' '+noun(r.visits)+'.'
  const commission=r.commission?'<p class="hint">Комиссия при достижении цели до вычета расходов — <b>'+fmt(r.commission)+' ₽</b>.'+(r.diff?' Прирост к текущей — '+fmt(r.diff)+' ₽.':'')+'</p>':''
  result.hidden=false
  result.innerHTML='<span class="kpi">'+(sample?'Учебный пример':data.deals?'Ваш расчёт':'Сценарий по гипотезе')+'</span><div class="metric">'+fmt(r.need)+'</div><p class="biglabel">Цель по заявкам на месяц</p><div class="chart">'+row('Заявки сейчас',data.leads)+row('Для цели по сделкам',r.need,'target')+'</div><div class="note"><b>'+diff+'</b> '+show+'</div>'+commission+
    '<details><summary>Как получилось '+formatPct(r.pct)+' сделок из заявок</summary><p>'+(data.deals?fmt(data.deals)+' сделок делим на '+fmt(data.leads)+' обращений. На показ пришли '+formatPct(data.shows*100/data.leads)+' обратившихся. После показа купили '+formatPct(data.deals*100/data.shows)+'.':'Использована ожидаемая конверсия, которую вы указали.')+' Цель по сделкам делим на долю сделок из всех заявок. Дробные значения округляем вверх до целого. Это ориентир при той же конверсии. Сколько заявок принесут видео, можно узнать только по результатам публикаций.</p></details>'+
    '<div class="row"><button class="primary" data-brief>Обсудить стратегию</button><button class="secondary" id="print">Печать / PDF</button></div>'
  id('print').onclick=()=>{if(!sample)countAction('save');window.print()}
  if(!sample){countAction('ready');result.focus({preventScroll:true});if(matchMedia('(max-width:790px)').matches)result.scrollIntoView({block:'start'})}
}
function adjustRate(){
  const show=id('deals').value!=='' && +id('deals').value===0
  id('hypo').hidden=!show
  id('rate').disabled=!show
  id('rate').required=show
}
form.addEventListener('input',()=>{
  adjustRate();id('error').textContent=''
  result.innerHTML='<h2>Цель по заявкам</h2><p class="hint">Нажмите «Рассчитать», чтобы обновить результат.</p>';result.hidden=false
})
form.onsubmit=e=>{e.preventDefault();renderCalc(['leads','shows','deals','target','fee'].every(k=>id(k).value===id(k).defaultValue))}
id('example').onclick=()=>{form.reset();adjustRate();renderCalc(true)}
adjustRate();renderCalc(true)
