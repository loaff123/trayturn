import {samples} from './samples.mjs'
import {parse,csv} from './format.mjs'
const $=id=>document.getElementById(id)
let zh=false,key='citrus',rows=parse(samples.citrus),report,worker,custom
let original=false,bySlot=false,selected=null,raw=false,failed=false
const t=(en,cn)=>zh?cn:en
const say=(id,en,cn)=>$(id).textContent=t(en,cn)
const press=(el,on)=>el.setAttribute('aria-pressed',String(on))
const messages={
  size:['Use 1–120 trays and at most 16,000 characters.','输入 1–120 盘，最多 16000 个字符。'],
  header:['Use the exact header shown above.','请按上方格式填写表头。'],
  columns:['Each row needs five fields. Use 0 or 1 in the last column.','每行五列，末列填 0 或 1。'],
  distinct:['Use three distinct codes per tray.','每盘使用三个不同的编号。'],
  tray:['Use a unique tray ID, 1–16 letters, digits, underscores or hyphens starting with a letter.','托盘号不重复，英文字母开头，限 1–16 位英文字母、数字、下划线或短横线。'],
  products:['Use at most 16 samples.','样品种类最多 16 个。'],
  code:['Sample codes must be integers from 100 to 999.','样品编号须为 100–999 的整数。']
}
function chrome(){
  document.documentElement.lang=zh?'zh-CN':'en'
  say('lang','简体中文','English')
  say('tag','Sensory panel planner','感官评测排盘')
  say('heading','Serving order','上样顺序')
  const names={citrus:t('Citrus flight · 5 samples','柑橘饮品 · 5 样'),trade:t('Conflicting goals · 8 samples','目标冲突 · 8 样'),seven:t('Repeated blocks · 7 samples','重复分组 · 7 样'),split:t('Split panel · 6 samples','分组断开 · 6 样')}
  if(custom)names.custom=t('My trays','我的托盘')
  $('sample').replaceChildren(...Object.entries(names).map(([v,s])=>new Option(s,v,false,v===key)))
  $('sample').setAttribute('aria-label',t('Select a design','选择设计'))
  say('edit','Edit CSV','编辑 CSV')
  say('save','↓ Serving CSV','↓ 上样 CSV')
  say('source','Input CSV','输入 CSV')
  say('report','Audit JSON','审计 JSON')
  say('order','Tray sheet','托盘表')
  say('initial','Input','输入')
  say('suggested','Plan','方案')
  say('balance','Repeat counts','重复计数')
  say('meaning','How balance is scored','平衡度如何计分')
  say('print','Print flexible trays','打印可调整托盘')
  say('base','Use plan as input','用方案替换输入')
  say('freq','Sample counts','样品频次')
  say('next','Next sample','相邻')
  say('slot','Position','位置')
  say('title','Can you compare the samples?','样品间能否比较？')
  say('basis','Model and limitations','模型与局限')
  say('privacy','Local only · Examples are constructed · Save before reloading','仅在本机计算 · 案例为构造数据 · 刷新前请保存')
  say('modal','Edit trays','编辑托盘')
  say('hint','One tray per line. Use three different blind codes from 100 to 999. Set locked to 1 for a fixed order or 0 to allow changes. Use tray IDs only, no names.','每行一盘，使用三个不同的 100–999 盲码。末列填 1 固定顺序，填 0 允许调整。请仅使用托盘号，不填姓名。')
  $('label').textContent='tray,first,second,third,locked'
  say('cancel','Cancel','取消')
  say('run','Plan orders','重新排盘')
  const n=rows.length,f=rows.filter(r=>r.locked).length
  say('stats',n+' trays  /  '+f+' fixed  /  '+(n-f)+' flexible',n+' 盘  /  '+f+' 盘固定  /  '+(n-f)+' 盘可调整')
  $('work').hidden=!report
  $('save').disabled=!report||raw
  $('busy').textContent=report?'':failed?t('Calculation failed. Edit CSV to retry.','求解失败，请编辑后重试。'):t('Planning…','排盘中…')
}
function chosen(){return (!raw&&report.alternative)||report.balance}
function table(){
  const z=report.balance,res=chosen(),data=original?rows:res.trays
  if(original)say('guide','Viewing input. Serving CSV and print always use the plan. Fix keeps the input order.','正在查看输入。上样 CSV 与打印始终使用方案。固定会保留该盘输入顺序。')
  else say('guide','Each tray keeps its samples. Fix a tray to keep its input order.','保留每盘样品。点击固定可锁定该盘的输入顺序。')
  press($('initial'),original);press($('suggested'),!original)
  const head=t(['Tray','First','Second','Third','Input'],['盘号','第一','第二','第三','输入'])
  const cup=x=>'<span class="cup tint'+z.after.labels.indexOf(x)%7+'"><i></i>'+x+'</span>'
  $('orders').innerHTML='<thead><tr>'+head.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+
    data.map(({id,codes,locked},i)=>'<tr><th scope="row">'+id+'</th>'+codes.map(x=>'<td>'+cup(x)+'</td>').join('')+
    '<td><button class="pin" data-i="'+i+'" aria-pressed="'+locked+'" aria-label="'+t('Fix input order for ','固定输入顺序 ')+id+'">'+
    (locked?t('Fixed','已固定'):t('Fix','固定'))+'</button></td></tr>').join('')+'</tbody>'
  const prepared=res.trays.filter(r=>!r.locked)
  $('print').disabled=!prepared.length||raw
  $('base').disabled=raw
  $('cards').innerHTML=raw?'':prepared.map(r=>'<div class="ticket">TrayTurn  /  '+r.id+'<b>'+r.codes.join(' → ')+'</b></div>').join('')
}
function metrics(){
  const z=report.balance,res=chosen(),guard=res!==z
  const proved=z.proven&&(!guard||z.after.cost.join()===res.after.cost.join())
  $('badge').className=proved?'':'limited'
  $('badge').textContent=proved?t('Optimal balance','平衡度最优'):guard&&report.protectedProven?t('Protected optimum','保护条件下最优'):guard?t('Protected search limited','保护搜索已达上限'):t('Search limited','搜索已达上限')
  const names=t(['Same position','Same ordered pair'],['同位置重复','同相邻顺序重复'])
  $('metrics').innerHTML=names.map((name,i)=>'<div>'+name+'<strong><small>'+z.before.cost[i]+' → </small>'+res.after.cost[i]+'</strong></div>').join('')
  const trace=t('Separate lower bounds ','两项独立下界为 ')+z.lower.join(' / ')+t('. Search nodes ', '。搜索节点 ')+z.visited
  say('why','Input → plan. Count pairs of trays sharing the same sample in the same slot or the same immediate sequence. Three occurrences count as three repeats. Minimise position repeats first, then sequence repeats. ' +trace+'. Bounds can conflict. Optimal refers to these two counts only.',
    '输入 → 方案。同一样品在同一位置或同一有向相邻组合每出现于两盘就记一次。出现三次共记三次。优先最小化位置重复，再最小化相邻重复。'+trace+'。两项下界可能冲突，最优仅指这两项。')
  const notice=$('notice')
  notice.hidden=!report.alternative
  if(report.alternative){
    const losses=z.newlyUnresolved.map(p=>p.join('–'))
    if(z.designBefore.residualDF&&!z.designAfter.residualDF)losses.push(t('all residual df','全部残差自由度'))
    const pairs=losses.join(', ')
    notice.textContent=t('This balance-only result ('+z.after.cost.join(' / ')+') loses these comparisons: '+pairs+'. '+(raw?'Preview only. Return to the protected plan to export.':'The protected plan retains estimable contrasts and at least one residual degree of freedom if present. It can keep the original order.'),
      '该平衡方案（'+z.after.cost.join(' / ')+'）会失去以下比较：'+pairs+'。'+(raw?'仅供预览，返回保护方案后可导出。':'保护方案保留原本可做的比较，若原有残差自由度为正，也保留至少一个。可能保留原顺序。'))
    const btn=document.createElement('button')
    btn.textContent=raw?t('Back to protected plan','返回保护方案'):t('Preview balance only','预览只优化平衡度')
    btn.onclick=()=>{raw=!raw;original=false;selected=null;render();$('notice').querySelector('button').focus()}
    notice.append(document.createElement('br'),btn)
  }
  const info=res.designAfter,df=info.residualDF,total=info.contrasts,ok=total-info.unresolved.length
  const prior=z.designBefore
  const change=(total-prior.unresolved.length)+' → '+ok
  const freedom=prior.residualDF+' → '+df
  say('count','Estimable pairs · '+change+' of '+total+'   /   Residual df · '+freedom,
    '可估计的样品对 · '+change+'（共 '+total+' 对） / 残差自由度 · '+freedom)
  say('read','Additive effects of tray, position, sample and immediately preceding sample. No predecessor for the first slot. Estimability says nothing about precision. Zero residual degrees of freedom leaves no internal error estimate. Check sample allocation, randomisation and washout separately.',
    '假设托盘、位置、样品和前一样品的效应相加，首位没有前一样品。可估计不代表精度高。残差自由度为零时无法内部估计误差。仍需检查样品分配、随机分派和清口间隔。')
  $('missing').textContent=info.unresolved.length?t('Unresolved · ','无法区分 · ')+info.unresolved.map(x=>x.join('–')).join(', '):''
  $('basis').parentElement.open=!!info.unresolved.length||!df
}
function matrix(){
  const z=original?report.balance.before:chosen().after
  const labels=z.labels,cols=bySlot?t(['1st','2nd','3rd'],['第一','第二','第三']):labels
  press($('next'),!bySlot);press($('slot'),bySlot)
  const where=original?t('Input','输入'):t('Plan','方案')
  $('legend').textContent=where+' · '+(bySlot?t('Rows are samples, columns are positions.','行为样品，列为位置。'):t('Row → next sample. Orange means repeated.','行 → 下一个样品。橙色表示重复。'))+t(' Use arrow keys to move. Select a cell to trace trays.',' 方向键可移动，选择格子追溯托盘。')
  const grid=$('grid')
  grid.style.minWidth=(cols.length+1)*42+'px'
  grid.innerHTML='<thead><tr><th scope="col">'+(bySlot?'#':'→')+'</th>'+cols.map(c=>'<th scope="col">'+c+'</th>').join('')+'</tr></thead><tbody>'+
    (bySlot?z.positions:z.follows).map((r,i)=>'<tr><th scope="row">'+labels[i]+'</th>'+r.map((v,j)=>{
      if(!bySlot&&i===j)return '<td class="diag">—</td>'
      const cls=!v?'':v===1||bySlot?'one':'many'
      const title=labels[i]+' → '+cols[j]+' · '+v
      return '<td><button data-pos="'+i+','+j+'" aria-label="'+title+'" class="'+cls+'">'+v+'</button></td>'
    }).join('')+'</tr>').join('')+'</tbody>'
  const buttons=[...grid.querySelectorAll('button')]
  for(const btn of buttons)btn.tabIndex=-1
  const entry=buttons.find(btn=>btn.dataset.pos===selected)||buttons[0]
  entry.tabIndex=0
  trace()
}
function trace(){
  for(const el of $('grid').querySelectorAll('button'))press(el,el.dataset.pos===selected)
  const picked=[],trays=original?rows:chosen().trays
  const labels=report.balance.after.labels
  const [i,j]=(selected||'').split(',').map(Number)
  ;[...$('orders').tBodies[0].rows].forEach((tr,k)=>{
    const r=trays[k],slot=r.codes.indexOf(labels[i])
    const hit=!!selected&&slot>=0&&(bySlot?slot===j:r.codes[slot+1]===labels[j])
    tr.classList.toggle('lit',hit)
    if(hit)picked.push(r.id)
  })
  $('focus').hidden=!selected
  $('focus').textContent=selected?(picked.join(', ')||t('No matching trays','无匹配托盘')):''
}
function render(){
  chrome()
  if(report){metrics();table();matrix()}
}
function start(input,name,focusTray){
  worker?.terminate()
  rows=input;key=name
  if(name==='custom')custom=input
  report=null;raw=false;selected=null;original=false;failed=false
  $('cards').replaceChildren()
  chrome()
  function fail(){failed=true;chrome()}
  try{
    const w=new Worker('./worker.mjs',{type:'module'})
    worker=w
    w.onerror=()=>{if(w===worker)fail()}
    w.onmessage=e=>{
      if(w!==worker)return
      w.terminate()
      if(e.data.error){fail();return}
      report=e.data.report
      render()
      if(focusTray==null)$('orders').parentElement.scrollTop=0
      if(focusTray!=null)$('orders').querySelector('[data-i="'+focusTray+'"]')?.focus()
    }
    w.postMessage(rows)
  }catch{fail()}
}
$('lang').onclick=()=>{zh=!zh;render()}
$('orders').onclick=e=>{
  const el=e.target.closest('button')
  if(!el)return
  const index=Number(el.dataset.i)
  start(rows.map((r,i)=>i===index?{...r,locked:!r.locked}:r),'custom',index)
}
$('sample').onchange=e=>{
  const k=e.target.value
  bySlot=false
  start(k==='custom'?custom:parse(samples[k]),k)
}
$('grid').onfocusin=e=>{
  if(e.target.matches('button'))for(const btn of $('grid').querySelectorAll('button'))btn.tabIndex=btn===e.target?0:-1
}
$('grid').onkeydown=e=>{
  const pos=e.target.dataset.pos
  if(!pos||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return
  e.preventDefault()
  const [i,j]=pos.split(',').map(Number)
  const n=report.balance.after.labels.length,m=bySlot?3:n
  const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')
  const dy=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp')
  for(let k=1;k<=2;k++){
    const next=[(i+k*dy+n)%n,(j+k*dx+m)%m].join(',')
    const target=$('grid').querySelector('[data-pos="'+next+'"]')
    if(target){target.focus();break}
  }
}
$('grid').onclick=e=>{
  const pos=e.target.closest('button')?.dataset.pos
  if(pos){selected=pos===selected?null:pos;trace()}
}
for(const id of ['initial','suggested'])$(id).onclick=()=>{original=id==='initial';table();matrix()}
for(const id of ['next','slot'])$(id).onclick=()=>{bySlot=id==='slot';selected=null;matrix()}
const dialog=document.querySelector('dialog')
function edit(data){
  $('error').textContent=''
  $('data').value=csv(data)
  dialog.showModal()
}
$('edit').onclick=()=>edit(rows)
$('base').onclick=()=>edit(chosen().trays)
$('cancel').onclick=()=>dialog.close()
$('run').onclick=()=>{
  let data
  try{data=parse($('data').value)}
  catch(e){$('error').textContent=t(...(messages[e.message]||messages.columns));return}
  dialog.close()
  start(data,'custom')
}
function download(name,s){
  const a=document.createElement('a')
  a.download='trayturn-'+name
  const url=URL.createObjectURL(new Blob([s],{type:name.endsWith('.csv')?'text/csv':'application/json'}))
  a.href=url;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),5000)
}
$('print').onclick=()=>window.print()
$('source').onclick=()=>download('input.csv',csv(rows))
$('save').onclick=()=>{if(report&&!raw)download('plan.csv',csv(chosen().trays))}
$('report').onclick=()=>download('audit.json',JSON.stringify(report,null,2)+'\n')
start(rows,key)
