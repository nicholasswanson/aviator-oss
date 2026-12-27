'use strict'
const $ = id => document.getElementById(id)
const html = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const many = (xs,fn) => xs.map(fn).join('')
const short = sha => (sha || 'local').slice(0,7)
const unique = xs => [...new Set(xs)]
const clamp = (x,a,b) => Math.max(a,Math.min(b,x))
const data = JSON.parse($('payload').textContent)
const world=$('world'), canvas=world.querySelector('canvas')
const camera={x:0,y:0,scale:1}
const cache=new Map()
let base, originMode=data.preferDiscovery?'auto':'profile'
const lastSelection=new Map()
let project, journey, step, view, graph, changesIndex=0
let mode='product',tab='moment',pointer=null,toastTimer
const prefKey=()=> 'aviator.v1.'+project.id
const getName = j => view.names[j.id] || j.name
const currentChange = () => tab==='changes' ? project.changes[changesIndex] : null
const journeyFor = id => project.journeys.find(j=>j.id===id)
const options = (xs,current,fn=x=>x.name) => many(xs,x=>'<option value="'+html(x.id)+'"'+(x.id===current?' selected':'')+'>'+html(fn(x))+'</option>')
function flash(message){
  $('toast').textContent=message
  $('toast').hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>{$('toast').hidden=true},3400)
}
function save(){
  cache.set(prefKey(),view)
  try{ localStorage.setItem(prefKey(),JSON.stringify(view)) }
  catch { flash('Kept in this tab. Export your notes to save them.') }
}
function getView(){
  const blank={names:{},positions:{},intent:{},groups:{},reviews:{},base:''}
  if(cache.has(prefKey())) return cache.get(prefKey())
  try{ return {...blank,...JSON.parse(localStorage.getItem(prefKey())||'{}')} }
  catch { return blank }
}
function fit(){Object.assign(camera,{x:0,y:0,scale:1})}
function selectProject(id,keep=false){
  pauseTimeline()
  const restore=keep&&inPast()&&id===base.id?frame().key:null
  base=data.projects.find(p=>p.id===id)||data.projects[0]
  frames=(originMode==='auto'||!base.discovery)&&base.timeline?base.timeline.frames:[]
  const index=frames.findIndex(f=>f.key===restore)
  chooseFrame(index<0?frames.length-1:index)
  if(!keep){tab='moment'; fit()}
  render(keep)
}
function selectStep(id,jid){
  pauseTimeline()
  if(!journey)return
  const next=journeyFor(jid)||[journey,...project.journeys].find(j=>j.path.includes(id))
  if(!next||!project.steps[id])return
  journey=next
  step=project.steps[id]
  rememberSelection()
  tab='moment'
  if($('modal').open)$('modal').close()
  render()
}
function inspectStep(id,jid){
  selectStep(id,jid)
  showInspector()
}
function showInspector(){
  if(window.matchMedia?.('(max-width:820px)').matches)$('walk').scrollIntoView({block:'start'})
}
function setMode(m){
  mode=m;fit();render(true)
}
function setStatus(problem=false){
  $('status').className='live'+(problem?' problem':data.live?' on':'')
  $('status').textContent=problem?'Refresh failed · last good map':data.live?'Watching locally':'Snapshot'
}
function render(keepScroll=false){
  renderTime()
  document.querySelectorAll('[data-origin]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.origin===originMode))
  $('project').innerHTML=options(data.projects,project.id)
  $('journey').innerHTML=journey?options(project.journeys,journey.id,j=>(view.groups[j.id]?view.groups[j.id]+' / ':'')+getName(j)):'<option>No paths detected</option>'
  $('revision').textContent=(inPast()?'History':project.branch)+' · '+short(project.head)+(project.dirty.length||project.working?' + edits':'')
  $('revision').title=project.head||project.fingerprint
  $('revision').className='revision mono'+(project.dirty.length?' dirty':'')
  $('changeCount').textContent=inPast()?'':project.changes.length
  $('brief').firstChild.textContent=tab==='changes'&&step?'Brief · '+step.name+' ':'Prepare agent brief '
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode))
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===tab))
  $('walk').innerHTML=journey?many(journey.path,(id,i)=>'<button data-step="'+html(id)+'" aria-pressed="'+(id===step.id)+'"><i>'+(i+1)+'</i>'+html(project.steps[id].name)+'</button>'):'<button data-act="snapshots">View all snapshots ›</button>'
  $('panel').innerHTML=!journey&&!frame()?'<p>No traced interactions. Use the product overview to review source.</p>':!journey||inPast()&&tab==='changes'?deltaBody():tab==='moment'?historyNote()+inspect():historyPanel()
  if(!keepScroll)$('panel').scrollTop=0
  world.className=mode
  if(!journey){
    graph={nodes:[],edges:[],total:0}
    $('nodes').innerHTML=''
    $('legend').textContent='Inferred from source'
    $('emptyMap').innerHTML='<strong>No paths detected</strong><p>Aviator scanned '+countWord(project.report?.routes??project.counts.routes,'route')+' across '+countWord(project.report?.files??project.counts.files,'module')+'. It could not connect the actions in this revision.</p>'+
      (inPast()?'<button class="border" data-at="'+(timeIndex+1)+'">Next snapshot →</button>':'')
    paint()
    return
  }
  const overlay=currentChange()||project.changes.find(c=>c.working)
  graph=graphModel(project,journey,step,mode,view.positions,overlay)
  $('nodes').innerHTML=many(graph.nodes,(node,i)=>{
    const born=mode!=='code'&&frame()?.delta?.newStates.includes(node.key)
    const css=['node',mode,node.on?'on':'',node.active?'picked':'',node.changed?'changed':'',born?'born':''].join(' ')
    const hint=mode==='code'?node.key:node.label+(born?' · New':'')+' · '+node.items.length+(node.items.length===1?' linked action':' linked actions')
    return '<button data-node="'+i+'" class="'+css+'" title="'+html(hint)+'" aria-label="'+html(hint)+'"><span class="circle"><i></i></span><b>'+html(node.label)+'</b></button>'
  })
  $('legend').innerHTML=(overlay?'<i class="warm"></i> '+(overlay.working?'In progress':'Change')+' · ':'')+(mode==='code'?'Solid imports · dotted shared evidence':mode==='custom'?'Drag states or use arrow keys':project.report?.paths?'<i></i> Inferred from source':project.generated?'Source leads · unverified':'<i></i> Selected journey')+(graph.total>graph.nodes.length?' · '+graph.nodes.length+' of '+graph.total:'')
  if(mode==='product'&&frame()?.delta?.newStates.length)$('legend').innerHTML='<i class="newDot"></i> New state'
  paint()
}
function paint(){
  if(!graph||!world.clientWidth||!world.clientHeight)return
  world.dataset.zoomed=camera.scale>1?'true':'false'
  const style=getComputedStyle(document.documentElement)
  const color=name=>style.getPropertyValue('--'+name).trim()
  const positions=drawMap(canvas,graph,camera,{blue:color('blue'),warm:color('warn'),line:color('line')},Math.min(window.devicePixelRatio||1,2),world.clientWidth,world.clientHeight)
  Array.from($('nodes').children).forEach((b,i)=>{
    const p=positions.get(graph.nodes[i].key)
    b.style.left=p.x+'px'
    b.style.top=p.y+'px'
  })
  $('arrows').innerHTML=mode==='code'?'':many(graph.edges.filter(e=>e.on&&e.points),e=>{
    const n=journey.path.findIndex(k=>e.items.some(t=>t.id===k))
    const [x,y]=e.points[e.a===e.b?24:20]
    if(n<0||x<15||x>world.clientWidth-15||y<12||y>world.clientHeight-12)return ''
    return '<i class="'+(e.active?'active':'')+'" style="left:'+x+'px;top:'+y+'px">'+(n+1)+'</i>'
  })
  $('percent').textContent=Math.round(camera.scale*100)+'%'
  if((graph.nodes.length||frame()&&!frame().count) && !interactive.hidden && !snapshot.hidden) snapshot.hidden=true
}
function modal(title,body){
  pauseTimeline()
  $('mt').textContent=title
  $('dialogbody').innerHTML=body
  if(!$('modal').open)$('modal').showModal()
  $('modal').scrollTop=0
}
function safeUrl(value){
  try{
    const u=new URL(value)
    return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u:null
  }catch{return null}
}
function link(url,title){
  const u=safeUrl(url)
  return u?'<a target="_blank" rel="noopener noreferrer" href="'+html(u.href)+'">'+html(title)+' ↗</a>':html(title)
}
function github(path){return project.repo?'https://github.com/'+project.repo+'/'+path:null}
function source(file,line){
  const clean=project.head && !project.dirty.includes(file)&&!(inPast()&&frame().working&&!frame().hasImports)
  const url=clean && github('blob/'+encodeURIComponent(project.head)+'/'+file.split('/').map(encodeURIComponent).join('/')+(line?'#L'+Number(line):''))
  return link(url,file+(line?' #'+line:''))
}
function reference(r){
  return '<div class="evidence">'+source(r.file,r.line)+'<span class="mono">'+html(r.role||'Source')+' · '+html(r.matched)+'</span></div>'
}
function jump(id,label,jid){
  return '<button class="chip" data-step="'+html(id)+'"'+(jid?' data-jid="'+html(jid)+'"':'')+'>'+html(label||project.steps[id].name)+'</button>'
}
function block(title,body,color=''){
  return '<section class="block"><h3><i class="mark '+color+'"></i>'+html(title)+'</h3>'+body+'</section>'
}
function reviewBlock(){
  if(inPast())return '<div class="reviewbox"><h3>Why these actions connect</h3><p>'+html(journey.reason)+'</p><p class="note">Inferred from this revision. Reviews and recorded intent are available on the latest scan.</p><button data-act="snapshots" class="soft">View snapshot changes ›</button></div>'
  const decision=view.reviews[journey.id]
  const current=decision?.snapshot===project.report.snapshot
  const note=decision&&!current?'The source changed since your last review. Recheck this path.':current?
    (decision.decision==='keep'?'Kept for review on this device.':'Dismissed on this device. Tap again to undo.'):'Keep this as a useful journey?'
  const tests=journey.checked?' Test code references '+journey.checked+' of '+journey.path.length+' actions.':''
  return '<div class="reviewbox"><h3>Why these actions connect</h3><p>'+html(journey.reason)+'</p><div class="note">Inferred from code.'+tests+' No browser run recorded.</div>'+
    '<div class="meta">'+html(note)+'</div><div class="flex">'+many(['keep','dismiss'],key=>
      '<button class="border" data-review="'+key+'" aria-pressed="'+!!(current&&decision?.decision===key)+'">'+(key==='keep'?'Keep':'Dismiss')+'</button>')+
    (base.discovery?'<button data-act="compare" class="soft">Compare evidence</button>':'')+'</div></div>'
}
function review(decision){
  const prev=view.reviews[journey.id]
  if(prev?.decision===decision&&prev.snapshot===project.report.snapshot)delete view.reviews[journey.id]
  else view.reviews[journey.id]={decision,snapshot:project.report.snapshot}
  save()
  render(true)
}
function compare(){
  const d=base.discovery
  if(!d?.journeys.length)return
  const report=d.report
  const covered=unique(d.journeys.map(j=>j.route)).length
  const current=originMode==='auto'?journey:d.journeys.find(j=>j.path.some(k=>d.comparison.byAction[k].some(x=>x.id===step.id)))
  const matches=new Map()
  for(const key of current?.path||[])for(const row of d.comparison.byAction[key]){
    if(!matches.has(row.id))matches.set(row.id,new Set())
    for(const line of row.lines)matches.get(row.id).add(line)
  }
  const selectManual=id=>'<button class="chip" data-origin="profile" data-step="'+html(id)+'">'+html(base.steps[id].name)+'</button>'
  const reviews=d.journeys.map(j=>view.reviews[j.id]).filter(r=>r?.snapshot===report.snapshot)
  const count=k=>reviews.filter(r=>r.decision===k).length
  const list=many(d.journeys,j=>{
    const r=view.reviews[j.id]
    const status=r?.snapshot===report.snapshot?(r.decision==='keep'?'Kept':'Dismissed'):r?'Recheck':'Unreviewed'
    return '<button class="entry" data-origin="auto" data-jid="'+html(j.id)+'" data-step="'+html(j.focus)+'"><strong>'+html(getName(j))+'</strong><div class="meta">'+html(j.route)+' · '+status+' · '+j.path.length+' actions</div></button>'
  })
  modal('Compare maps','<span class="cap">'+html(base.name)+' · '+html(short(base.head))+'</span>'+
    '<div class="metrics"><div><b>'+d.journeys.length+'</b>Discovered</div><div><b>'+base.journeys.length+'</b>Curated</div><div><b>'+reviews.length+'</b>Reviewed</div></div>'+
    '<p class="note">Aviator found paths on '+covered+' of '+report.routes+' routes in '+report.files+' source modules. It compared the results with the curated map afterward. Several paths can belong to one journey.</p>'+
    (current?'<div class="group"><h3>'+html(getName(current))+'</h3><p class="note">'+html(current.reason)+'</p><h3>Curated actions citing the same lines</h3>'+
      (matches.size?many([...matches],([k,lines])=>'<div class="evidence">'+selectManual(k)+'<span class="mono">'+html([...lines].join(' · '))+'</span></div>'):'<p class="note">No exact source lines in common.</p>')+
      '<p class="note">Shared lines point to related code. They cannot establish that two actions mean the same thing.</p></div>':
      '<p class="note">This curated action has no exact source line in common with the suggestions.</p>')+
    (d.comparison.unmatched.length?'<details><summary>Curated actions with no matching lines · '+d.comparison.unmatched.length+'</summary><div class="flex">'+many(d.comparison.unmatched,selectManual)+'</div></details>':'')+
    '<div class="group"><h3>All suggestions</h3><p class="note">'+count('keep')+' kept · '+count('dismiss')+' dismissed · '+(d.journeys.length-reviews.length)+' to review</p>'+list+'</div>'+
    '<div class="note">Scan '+html(short(report.snapshot))+' · '+html(report.parser)+' · '+report.skipped+' modules skipped</div>')
}
function inspect(){
  const t=step
  const paths=project.journeys.filter(j=>t.journeys.includes(j.id))
  const others=Object.values(project.steps).filter(o=>o.id!==t.id && (o.from===t.from||o.from===t.to))
  const intent=!inPast()&&view.intent[t.id]
  const observed=many(t.evidence,e=>block(e.current?'Observed at this revision':'Previous observation',
    '<p>'+html(e.result)+'</p><div class="note">'+html(e.method)+' · '+html(short(e.revision))+'</div>',e.current?'green':'orange'))
  const start='<div class="hero"><span class="cap" data-revision="'+html(short(project.head))+'">'+(project.report?.paths?'Inferred · '+html(journey.route):project.generated?'Source lead':'Action '+(journey.path.indexOf(t.id)+1)+' of '+journey.path.length)+'</span><h1>'+html(t.name)+'</h1><div class="path">'+html(project.states[t.from])+' <span>→</span> '+html(project.states[t.to]||'Outcome unknown')+'</div></div><hr>'
  return start+(t.needsCheck?'<div class="warning">Source moved, changed or is missing. Recheck this reading.</div>':'')+
    block(project.generated?'Discovered in source':'Reading of the code','<p>'+html(t.reading||'Review the linked source.')+'</p>')+
    (project.report?.paths?reviewBlock():observed||'<div class="note">No recorded run for this action.</div>')+
    (t.interpretation?block('Interpretation','<p>'+html(t.interpretation)+'</p>'):'')+
    block(intent?'Intended behavior':'Open decision','<p class="highlight">'+html(intent?.text||t.question||'What should happen here?')+'</p>'+
      (intent?'<div class="note">Your note · '+html(short(intent.revision))+'</div>':'')+(inPast()?'':'<button class="soft" data-act="intent">'+(intent?'Edit intent':'Record intent')+'</button>'),'blue')+
    '<details open><summary>Evidence · '+t.refs.length+'</summary>'+many(t.refs,reference)+'</details>'+
    (t.scenario?'<details><summary>How to reproduce</summary><p class="note">'+html(t.scenario)+'</p></details>':'')+
    '<details><summary>Journeys through this action · '+paths.length+'</summary><div class="flex">'+many(paths,j=>jump(t.id,getName(j),j.id))+'</div></details>'+
    (others.length?'<details><summary>Nearby actions · '+others.length+'</summary><div class="flex">'+many(others,o=>jump(o.id))+'</div></details>':'')
}
const implications={
  'Data rules':'Recheck the same input across every output that shares this rule.',
  'Navigation':'Check entry, return and direct links. A route alone cannot establish the resulting state.',
  'Interaction':'Compare the before and after states, including alternate entry points.',
  'Presentation':'Check the rendered interface. Keep the underlying product rule until evidence changes it.',
  'Checks':'Inspect what the test now measures. A test edit alone establishes no change in product behavior.',
  'Other':'Inspect the patch before attributing a behavior change.'
}
function historyPanel(){
  const c=currentChange()
  if(!c)return '<h2>Changes</h2><p class="note">This snapshot has no patches. Open a local Git checkout to see edits and recent history.</p>'
  const actions=c.steps.filter(id=>project.steps[id])
  const paths=c.journeys.map(journeyFor).filter(Boolean)
  return '<div class="panel-title"><h2>'+(c.working?'Working tree':'Revision review')+'</h2><p class="note">Highlights show possible impact. A commit alone does not confirm a release.</p></div>'+
    many(project.changes,(r,i)=>'<button class="entry" data-rev="'+i+'" aria-pressed="'+(i===changesIndex)+'"><span class="row"><strong>'+html(r.primary)+'</strong><span class="mono">'+html(r.working?'In progress':short(r.head))+'</span></span><span class="meta">'+html(r.time?.slice(0,10)||'Local edits')+' · '+html(r.signal)+'</span></button>')+
    (c.note?block('Curated review','<p>'+html(c.note)+'</p>','blue'):'')+
    block(c.categories.join(' · ')||'Review needed','<p>'+html(implications[c.primary])+'</p>','orange')+
    (c.check?'<div class="warning">'+html(c.check.result)+' '+link(c.check.url,'View check')+'</div>':'')+
    '<div class="meta">'+(c.working?'Uncommitted changes':link(github('commit/'+c.head),'Compare '+short(c.base)+' → '+short(c.head)))+'</div>'+
    '<div class="block"><h3>Actions to review · '+actions.length+'</h3><div class="flex">'+many(actions,k=>jump(k))+'</div></div>'+
    '<div class="block"><h3>Possibly affected journeys · '+paths.length+'</h3><div class="flex">'+many(paths,j=>jump(j.path.find(k=>actions.includes(k)),getName(j),j.id))+'</div></div>'+
    (c.related.length?'<details><summary>Same file only · '+c.related.length+'</summary><div class="flex">'+many(c.related,k=>jump(k))+'</div></details>':'')+
    '<details><summary>Changed files · '+c.files.length+'</summary>'+many(c.files,k=>'<div class="evidence mono">'+html(k)+'</div>')+'</details>'
}
function showNode(n){
  if(!n)return
  const steps=n.items.map(k=>project.steps[k]).sort((a,b)=>Number(journey.path.includes(b.id))-Number(journey.path.includes(a.id)))
  const code=mode==='code'
  const detail=code?source(n.key):'Choose an action to inspect its evidence.'
  const files=code?project.imports[n.key]||[]:[]
  modal(n.label,'<p class="note">'+detail+'</p>'+many(steps,t=>
    '<button class="entry" data-step="'+html(t.id)+'">'+html(t.name)+'<div class="meta">'+html(project.states[t.from])+' → '+html(project.states[t.to]||'Unknown')+'</div></button>')+
    (files.length?'<div class="group"><h3>Local imports</h3>'+many(files,f=>'<div class="evidence">'+source(f)+'</div>')+'</div>':''))
}
function inventory(){
  if(inPast()){
    const r=project.report
    const files=unique(Object.values(project.steps).flatMap(t=>t.refs.map(ref=>ref.file)))
    modal('Historical sources','<p class="meta">'+revisionLine(frame())+'</p><p>'+countWord(r.files,'module')+' · '+countWord(r.routes,'route')+' · '+countWord(r.paths,'path')+'</p>'+
      '<p class="note">Only files cited by discovered actions are listed here.</p>'+
      many(files,file=>'<div class="evidence">'+source(file)+'</div>')+
      '<div class="group"><button class="soft" data-act="snapshots">View snapshot changes ›</button></div>')
    return
  }
  const c=project.counts
  modal('Source inventory','<p>'+html(project.scope)+'</p><p class="meta">'+html(project.repo||project.name)+' · '+html(project.head||'Local')+'</p>'+
    '<div class="flex">'+many([[c.files,'files'],[c.routes,'routes'],[c.controls,'signals'],[c.links,'local imports'],[c.skipped,'over limits']],x=>'<span class="chip">'+x.join(' ')+'</span>')+'</div>'+
    '<div class="group"><h3>'+project.journeys.length+' '+(project.report?.paths?'discovered journeys':project.generated?'generated leads':'curated journeys')+'</h3><div class="note">The scanner reads routes, local imports and controls. '+(project.generated?'Follow the evidence to verify each action.':'Journey names, layout, code readings and observations come from the supplied profile and workspace.')+'</div>'+
    many(project.journeys,j=>'<button class="entry" data-jid="'+html(j.id)+'" data-step="'+html(j.focus||j.path[0])+'">'+html(getName(j))+'</button>')+'</div>'+
    '<details><summary>Discovered routes · '+c.routes+'</summary>'+many(project.routes,r=>'<div class="evidence">'+html(r.url)+'<div class="mono">'+source(r.file)+'</div></div>')+'</details>'+
    '<details><summary>Control and navigation signals · '+c.controls+'</summary>'+many(project.controls,k=>'<div class="evidence">'+html(k.label)+' · '+html(k.kind)+'<div class="mono">'+source(k.file,k.line)+'</div></div>')+'</details>')
}
function intentForm(){
  modal('Record intent','<p>'+html(step.question||step.name)+'</p><label>What should happen?<textarea id="decision" rows="5" placeholder="Describe the intended behavior…">'+html(view.intent[step.id]?.text)+'</textarea></label><p class="note">Saved locally for this action across journeys. You can clear it to reopen the decision.</p><button class="primary" data-act="remember">Save intent</button>')
}
function workspace(){
  modal('Workspace','<label>Journey name<input type="text" id="name" value="'+html(getName(journey))+'"></label><label>Group<input type="text" id="group" value="'+html(view.groups[journey.id])+'" placeholder="Optional group"></label>'+
    '<div class="flex"><button class="primary" data-act="rename">Save journey</button><button class="border" data-act="reset">Reset custom layout</button></div>'+
    '<div class="group"><h3>Local preferences</h3><p class="note">Names, groups, positions and intended behavior stay in this browser. Use a file to transfer them to another device or snapshot.</p>'+
    '<div class="flex"><button class="border" data-act="export">Export preferences</button><button class="border" data-act="import">Import preferences</button><input hidden id="prefs" type="file" accept=".json"></div><p id="error" role="alert"></p></div>')
  $('prefs').onchange=async e=>{
    try{
      const file=e.target.files[0]
      if(!file)return
      if(file.size>2e6)throw Error('File too large.')
      const saved=JSON.parse(await file.text())
      if(saved.project!==project.id||saved.version!==1)throw Error('Choose a preferences file for '+project.name+'.')
      const both=base.discovery?[base,base.discovery]:[base]
      for(const j of both.flatMap(p=>p.journeys))for(const field of ['names','groups']){
        const val=saved[field]?.[j.id]
        if(typeof val==='string')view[field][j.id]=val
      }
      for(const j of both.flatMap(p=>p.journeys)){
        const r=saved.reviews?.[j.id]
        if(['keep','dismiss'].includes(r?.decision)&&typeof r.snapshot==='string')view.reviews[j.id]={decision:r.decision,snapshot:r.snapshot}
      }
      for(const id of both.flatMap(p=>Object.keys(p.steps))){
        const item=saved.intent?.[id]
        if(typeof item?.text==='string')view.intent[id]={text:item.text,revision:String(item.revision||'')}
      }
      for(const id of both.flatMap(p=>Object.keys(p.states))){
        const pos=saved.positions?.[id]
        if(Array.isArray(pos)&&pos.length===2&&pos.every(n=>Number.isFinite(n)&&n>=0&&n<=1))view.positions[id]=pos
      }
      save();$('modal').close();render();flash('Preferences imported.')
    }catch(err){$('error').textContent=err.message}
  }
}
function download(file,text,type='text/plain'){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([text],{type}))
  a.download=file
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function openUI(){
  const route=journey.route||'/'
  const url=previewURL(view.base||project.preview,route)
  modal('Open the interface','<p>'+html(getName(journey))+' · <span class="mono">'+html(route)+'</span></p>'+
    '<label>App or preview origin<input id="base" type="url" placeholder="http://localhost:3000" value="'+html(url?.origin||'')+'"></label><p class="note">Start your app separately. This opens the entry route in a new tab. Its build and sign-in state may differ from this map.</p>'+
    '<a id="openLink" class="primary" href="#" target="_blank" rel="noreferrer noopener">Open route ↗</a><div class="note" id="target"></div>')
  function update(){
    const dest=previewURL($('base').value,route)
    $('openLink').hidden=!dest
    $('openLink').href=dest?.href||'#'
    $('target').textContent=dest?.href||'Enter a valid HTTP or HTTPS address to continue.'
  }
  $('base').oninput=update
  $('openLink').onclick=()=>{view.base=new URL($('openLink').href).origin;save()}
  update()
}
function previewURL(base,route){
  const u=safeUrl(base)
  if(!u)return null
  try{
    const dest=new URL(route,u.origin)
    return dest.origin===u.origin && !dest.username && !dest.password ? dest : null
  }catch{return null}
}
function briefText(){
  const t=step, intent=!inPast()&&view.intent[t.id], c=currentChange()
  const goal=intent?'Implement the recorded intent after reproducing the current behavior.':'Investigate and reproduce. Ask for the open decision before changing behavior.'
  return [
    '# '+getName(journey)+' / '+t.name,
    inPast()?'Historical scan · '+stamp(frame(),true)+'. Compare with the current revision before drawing conclusions.':'',
    goal,
    'Project · '+(project.repo||project.name)+' @ '+(project.head||project.fingerprint)+(project.dirty.length?' + uncommitted edits':''),
    'Reference · '+[project.id,journey.id,t.id].join('/'),
    'Entry · '+(journey.route||project.states[t.from]),
    journey.reason?'Inferred from source · '+journey.reason+' Reproduce this path before relying on it.':'',
    'Walk · '+journey.path.map(id=>project.steps[id].name).join(' → '),
    'Source reading · '+(t.reading||'Unverified')+(t.needsCheck?' (needs rechecking)':''),
    ...t.evidence.map(e=>(e.current?'Observation':'Prior observation')+' @ '+e.revision+' · '+e.method+' · '+e.result),
    !t.evidence.length?'No run is recorded.':'',
    intent?'Intended behavior · '+intent.text:'Open decision · '+(t.question||'What should happen?'),
    'Reproduce · '+(t.scenario||'Use safe test fixtures to exercise the selected action.'),
    c&&c.steps.includes(t.id)?'Review · '+c.head+' · '+c.signal+' · '+implications[c.primary]:'',
    'Inspect these references',
    ...t.refs.map(r=>'- '+r.file+(r.line?'#L'+r.line:'')+' · '+(r.role||'Source')+' · '+r.matched),
    'Check related paths · '+unique(project.journeys.filter(j=>j.path.some(id=>project.steps[id].refs.some(a=>t.refs.some(b=>a.file===b.file)))).map(getName)).slice(0,8).join(', '),
    'Use isolated data. Avoid production writes or live external jobs. Report the revision, steps, visible result and any unverified assumptions under the same reference. Include a regression check for an agreed change.'
  ].filter(Boolean).join('\n\n')
}
function brief(){
  modal('Prepare agent brief','<p class="note">Edit and hand this to your coding agent. Nothing runs or leaves this page automatically.</p><textarea id="prompt" aria-label="Agent brief">'+html(briefText())+'</textarea><div class="flex"><button class="primary" data-act="copy">Copy brief</button><button class="border" data-act="download">Save Markdown</button><span role="status" class="note" id="copied"></span></div>')
}
const actions={
  compare,
  snapshots:frameDetails,
  intent:intentForm,
  remember(){
    const text=$('decision').value.trim()
    if(text)view.intent[step.id]={text,revision:project.head||project.fingerprint}
    else delete view.intent[step.id]
    save();$('modal').close();render()
  },
  rename(){
    view.names[journey.id]=$('name').value.trim()||journey.name
    view.groups[journey.id]=$('group').value.trim()
    save();$('modal').close();render()
  },
  reset(){view.positions={};save();$('modal').close();setMode('custom')},
  export(){download('aviator-'+project.id+'.json',JSON.stringify({...view,base:undefined,project:project.id,version:1},null,2),'application/json')},
  import(){$('prefs').click()},
  async copy(){
    try{await navigator.clipboard.writeText($('prompt').value);$('copied').textContent='Copied'}
    catch{$('prompt').select();$('copied').textContent='Selected for manual copy.'}
  },
  download(){download(step.id+'-brief.md',$('prompt').value,'text/markdown')}
}
function zoom(delta){
  if(!delta)fit()
  else camera.scale=clamp(camera.scale*(delta>0?1.18:1/1.18),.55,2.8)
  paint()
}
function position(n,x,y){
  n.x=clamp(x,.13,.87);n.y=clamp(y,.1,.82)
  view.positions[n.key]=[n.x,n.y]
  paint()
}
function hit(x,y){
  const rect=world.getBoundingClientRect()
  let closest=null, distance=11
  for (const edge of graph.edges)for(const [px,py] of edge.points||[]){
    const d=Math.hypot(px+rect.left-x,py+rect.top-y)
    if(d<=distance && edge.items.length){distance=d;closest=edge}
  }
  if(!closest)return
  const selected=closest.items.find(t=>journey.path.includes(t.id))
  if(selected||closest.items.length===1)inspectStep((selected||closest.items[0]).id)
  else modal('Connected actions',many(closest.items,t=>'<button class="entry" data-step="'+html(t.id)+'">'+html(t.name)+'</button>'))
}
world.addEventListener('pointerdown',e=>{
  if(e.button!==0||pointer||!journey)return
  pauseTimeline()
  const index=e.target.closest('[data-node]')?.dataset.node
  const node=graph.nodes[index]
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,node,move:false,start:mode==='custom'&&node?{...node}:{...camera}}
  world.setPointerCapture(e.pointerId)
})
world.addEventListener('pointermove',e=>{
  const p=pointer
  if(!p||p.id!==e.pointerId)return
  const dx=e.clientX-p.x,dy=e.clientY-p.y
  if(!p.move&&Math.hypot(dx,dy)<5)return
  p.move=true
  if(p.node&&mode==='custom'){
    position(p.node,p.start.x+dx/world.clientWidth/camera.scale,p.start.y+dy/world.clientHeight/camera.scale)
  }else{
    camera.x=p.start.x+dx;camera.y=p.start.y+dy;paint()
  }
})
world.addEventListener('pointerup',e=>{
  const p=pointer
  if(!p||p.id!==e.pointerId)return
  pointer=null
  if(!p.move){
    if(p.node)showNode(p.node)
    else hit(e.clientX,e.clientY)
  }else if(p.node&&mode==='custom')save()
})
world.addEventListener('pointercancel',()=>{pointer=null})
world.addEventListener('keydown',e=>{
  const n=graph.nodes[e.target.dataset.node]
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
  if(!n||mode!=='custom'||!dir)return
  e.preventDefault()
  position(n,n.x+dir[0]*.025,n.y+dir[1]*.025);save()
})
world.addEventListener('wheel',e=>{
  if(!e.ctrlKey&&!e.metaKey)return
  e.preventDefault();zoom(-Math.sign(e.deltaY))
},{passive:false})
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  const d=b.dataset
  if(b!==$('play'))pauseTimeline()
  if(d.at!==undefined){
    seek(Number(d.at))
    if(d.path){
      const j=journeyFor(d.path)
      if(j)selectStep(j.focus||j.path[0],j.id)
    }
    if(window.matchMedia?.('(max-width:820px)').matches)window.scrollTo(0,0)
  }
  else if(d.origin){
    if(d.origin===originMode&&!d.step)return
    originMode=d.origin
    if($('modal').open)$('modal').close()
    selectProject(base.id)
    if(d.step)selectStep(d.step,d.jid)
  }
  else if(d.review)review(d.review)
  else if(d.mode)setMode(d.mode)
  else if(d.tab){tab=d.tab;render();showInspector()}
  else if(d.rev!==undefined){changesIndex=Number(d.rev);render(true)}
  else if(d.step)inspectStep(d.step,d.jid)
  else if(d.node!==undefined&&e.detail===0)showNode(graph.nodes[d.node])
  else if(d.zoom!==undefined)zoom(Number(d.zoom))
  else if(d.act&&Object.prototype.hasOwnProperty.call(actions,d.act))actions[d.act]()
})
$('project').onchange=e=>selectProject(e.target.value)
$('returnMap').onclick=()=>window.scrollTo(0,0)
$('journey').onchange=e=>{
  const j=journeyFor(e.target.value)
  selectStep(j.focus||j.path[0],j.id)
}
$('compare').onclick=()=>inPast()?frameDetails():compare()
$('sources').onclick=inventory
$('preview').onclick=openUI
$('more').onclick=workspace
$('brief').onclick=brief
$('close').onclick=()=>$('modal').close()
$('modal').onclick=e=>{if(e.target!==$('modal'))return;const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()}
// Keep the pre-rendered maps available until the interactive viewer has painted.
const interactive=$('interactive'), snapshot=$('snapshot')
try{
  interactive.hidden=false
  bindTimeline()
  selectProject(data.projects[0].id)
  setStatus()
  if(typeof startOverview==='function'&&data.projects.every(p=>p.overview))startOverview()
  if(typeof ResizeObserver==='function')new ResizeObserver(paint).observe(world)
  else window.addEventListener('resize',paint)
  window.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener?.('change',paint)
}catch(error){
  interactive.hidden=true
  snapshot.hidden=false
  console.error('Could not start interactive mode. Showing the readable preview.',error)
}
if(data.live && (!interactive.hidden||!$('overview').hidden)){
  let last=JSON.stringify(data.projects),busy=false
  setInterval(async()=>{
    if(busy||($('sheet')?.open&&!(typeof shouldPollOverview==='function'&&shouldPollOverview()))||pointer||playTimer!==null||$('modal').open||document.hidden)return
    busy=true
    try{
      const resp=await fetch('/map.json',{cache:'no-store'})
      if(!resp.ok)throw Error('Refresh failed')
      const update=await resp.json(), next=JSON.stringify(update.projects)
      if(next!==last&&!pointer&&playTimer===null&&!$('modal').open){
        data.projects=update.projects
        // Retry this revision on the next tick if a map gesture is in flight.
        if(typeof updateOverview==='function'&&updateOverview()===false)return
        if(!interactive.hidden)selectProject(project.id,true)
        last=next
        flash('Map refreshed from local source.')
      }
      setStatus()
      if(typeof overviewStatus==='function')overviewStatus(false)
    }catch{setStatus(true);if(typeof overviewStatus==='function')overviewStatus(true)}finally{busy=false}
  },4000)
}
