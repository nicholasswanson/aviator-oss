// Timeline and viewer share the same closure in both exported and live maps.
let frames=[],timeIndex=-1,playTimer=null
const frame=()=>frames[timeIndex]
const inPast=()=>!!frame()&&!frame().current
const currentMap=()=>base.discovery||base
const timeMap=i=>frames[i]?.current?currentMap():frames[i]
const stamp=(f,long=false)=>{
  if(!f.at)return 'Current scan'
  return new Date(f.at).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',
    ...(long?{year:'numeric',second:'2-digit',timeZoneName:'short'}:{})})
}
const countWord=(n,word)=>n+' '+word+(n===1?'':'s')
function summary(f){
  const d=f.delta
  if(!d)return 'First scan'
  const counts=[d.added.length?'+'+d.added.length:'',d.removed.length?'−'+d.removed.length:''].filter(Boolean)
  if(counts.length)return counts.join(' / ')+(counts.length===1&&d.added.length+d.removed.length===1?' path':' paths')
  if(d.moved.length)return 'Route moved'
  if(d.revised.length)return countWord(d.revised.length,'path')+' revised'
  if(d.sources.length)return 'Evidence changed'
  return 'Same paths'
}
function chooseFrame(index){
  timeIndex=frames.length?clamp(index,0,frames.length-1):-1
  const f=frame()
  const auto=originMode==='auto'&&base.discovery&&(base.discovery.journeys.length||f)
  const latest=auto?{...base,...base.discovery}:base
  if(inPast()){
    project={id:base.id,name:base.name,repo:base.repo,scope:base.scope,generated:true,
      branch:f.branch,head:f.revision,fingerprint:f.report.fingerprint,dirty:f.dirty,working:f.working,
      report:f.report,journeys:f.journeys,states:f.states,steps:f.steps,imports:f.imports,changes:[]}
  }else if(f&&!f.count){
    project={...latest,states:{},steps:{},journeys:[],changes:[]}
  }else project=latest
  if(f)project={...project,layout:base.timeline.layout}
  view=getView()
  const saved=lastSelection.get(base.id+'/'+originMode)
  journey=journeyFor(saved?.journey)||project.journeys[0]
  step=journey?project.steps[journey.id===saved?.journey&&journey.path.includes(saved.step)?saved.step:journey.focus||journey.path[0]]:null
  if(!saved&&journey)rememberSelection()
  changesIndex=0
}
function rememberSelection(){
  lastSelection.set(base.id+'/'+originMode,{journey:journey.id,step:step.id})
}
function seek(i,fromPlay=false){
  if(!fromPlay)pauseTimeline()
  if(!frames.length||!Number.isInteger(i))return
  if($('modal').open)$('modal').close()
  chooseFrame(i)
  tab='moment'
  render()
}
function transport(){
  const running=playTimer!==null
  const label=running?'Pause timeline':'Play timeline'
  $('play').title=label
  $('play').setAttribute('aria-label',label)
  $('play').innerHTML='<svg viewBox="0 0 18 18">'+(running?
    '<path d="M4 3h3v12H4zm7 0h3v12h-3z"/>':'<path d="M4 2.9a.8.8 0 0 1 1.2-.7l10 6.1a.8.8 0 0 1 0 1.4l-10 6.1a.8.8 0 0 1-1.2-.7z"/>')+'</svg>'
}
function pauseTimeline(){
  if(playTimer===null)return
  clearTimeout(playTimer)
  playTimer=null
  transport()
}
function playTimeline(){
  if(playTimer!==null){pauseTimeline();return}
  if(!frames.length)return
  if(!inPast())seek(0)
  function advance(){
    if(document.hidden||pointer||$('modal').open||!inPast()){pauseTimeline();return}
    seek(timeIndex+1,true)
    if(!inPast())pauseTimeline()
    else playTimer=setTimeout(advance,2000)
  }
  playTimer=setTimeout(advance,2000)
  transport()
}
function renderTime(){
  const f=frame()
  $('timeline').hidden=!f
  $('interactive').dataset.time=f?'on':'off'
  $('mapchoice').hidden=!base.discovery||(!base.discovery.journeys.length&&!base.timeline)
  $('foundCount').textContent=f?f.count:base.discovery?.journeys.length||0
  $('manualCount').textContent=base.journeys.length
  $('compare').textContent=inPast()?'Snapshots ↗':'Compare ↗'
  $('compare').hidden=!inPast()&&!base.discovery?.journeys.length
  $('preview').hidden=inPast()||!journey
  $('brief').disabled=!journey
  $('more').disabled=!journey
  $('journey').disabled=!journey
  $('emptyMap').hidden=!!journey
  $('tools').style.visibility=journey?'':'hidden'
  $('modes').style.visibility=journey?'':'hidden'
  $('tabTitle').textContent=inPast()?'Scan changes':'Changes'
  if(!f)return
  const max=frames.length-1, range=$('scrub')
  range.max=max
  range.value=timeIndex
  range.setAttribute('aria-valuetext',(timeIndex+1)+' of '+frames.length+', '+stamp(f,true)+', '+countWord(f.count,'path')+', '+summary(f))
  $('when').textContent=stamp(f)
  $('frameNo').textContent=(timeIndex+1)+' / '+frames.length
  $('delta').textContent=summary(f)+' ›'
  $('delta').dataset.changed=f.delta&&(f.delta.added.length||f.delta.revised.length||f.delta.removed.length||f.delta.moved.length)?'yes':'no'
  $('previous').disabled=timeIndex===0
  $('next').disabled=$('latest').disabled=!inPast()
  $('progress').style.width=100*timeIndex/max+'%'
  $('ticks').innerHTML=many(frames,(_,i)=>max>24&&i%Math.ceil(max/24)&&i!==max?'':'<i style="left:'+100*i/max+'%" class="'+(i<=timeIndex?'done':'')+'"></i>')
  transport()
}
function revisionLine(f){
  const rev=f.revision&&project.repo?link(github('commit/'+f.revision),short(f.revision)):html(short(f.revision||f.key))
  return '<span class="mono">'+rev+(f.working?' + edits':'')+'</span> · '+html(stamp(f,true))
}
function deltaBody(){
  const f=frame(),d=f.delta,prev=frames[timeIndex-1]
  const items=(ids,i)=>many(ids,id=>{
    const j=timeMap(i).journeys.find(x=>x.id===id)
    return '<button class="entry" data-at="'+i+'" data-path="'+html(j.id)+'">'+html(getName(j))+'<div class="meta">'+html(j.route)+' · View '+(i===timeIndex?'this':'previous')+' snapshot</div></button>'
  })
  const group=(ids,title,i=timeIndex)=>ids.length?'<div class="group"><h3>'+title+' · '+ids.length+'</h3>'+items(ids,i)+'</div>':''
  const top='<p class="meta">'+revisionLine(f)+'</p><h2>'+countWord(f.count,'discovered path')+'</h2>'
  if(!d)return top+'<p class="note">First saved scan in this series. There is no earlier snapshot to compare.</p>'
  const compare=project.repo&&prev.revision&&f.revision&&prev.revision!==f.revision?
    link(github('compare/'+prev.revision+'...'+f.revision),'Compare code'):''
  return top+'<p class="note">Compared with '+html(short(prev.revision||prev.key))+' · '+countWord(prev.count,'path')+'. '+compare+'</p>'+
    (!d.added.length&&!d.removed.length&&!d.revised.length?'<p class="note">The same paths were detected in both scans.</p>':'')+
    group(d.added,'New paths')+group(d.removed,'No longer detected',timeIndex-1)+group(d.revised,'Revised paths')+
    many(d.moved,m=>'<div class="group"><h3>Route moved</h3><p class="mono">'+html(m.from)+' → '+html(m.to)+'</p><p>'+countWord(m.paths.length,'path')+' retained.</p></div>')+
    (d.sources.length?'<details><summary>Evidence changed · '+d.sources.length+'</summary><p class="note">A reference or its file changed. The path still has the same actions.</p>'+items(d.sources,timeIndex)+'</details>':'')
}
function frameDetails(){
  if(!frame())return
  modal('Snapshot changes',deltaBody()+'<div class="group"><h3>All snapshots</h3><p class="note">Each stop is a saved source scan. Commits between stops may be missing. Runtime behavior and releases are unverified.</p>'+
    many(frames,(f,i)=>'<button class="entry" data-at="'+i+'" aria-pressed="'+(i===timeIndex)+'"><span class="row"><strong>'+html(stamp(f))+'</strong><span class="mono">'+html(short(f.revision||f.key))+'</span></span><span class="meta">'+(i+1)+' / '+frames.length+' · '+countWord(f.count,'path')+' · '+summary(f)+'</span></button>')+'</div>')
}
function historyNote(){
  const f=frame()
  if(!f||!journey)return ''
  const saved=lastSelection.get(base.id+'/'+originMode)
  const absent=saved&&saved.journey!==journey.id
  const isNew=f.delta?.added.includes(journey.id)
  if(!absent&&!inPast()&&!isNew)return ''
  return '<div class="frameNote">'+(absent?'Your selected path is absent here. Showing an available path. ':isNew?'First detected since the previous scan. ':'')+
    '<button class="soft" data-act="snapshots">'+(inPast()?'Historical scan':'Latest scan')+' · '+html(short(f.revision||f.key))+' ›</button></div>'
}
function bindTimeline(){
  $('play').onclick=playTimeline
  $('scrub').oninput=e=>seek(Number(e.target.value))
  $('scrub').onpointerdown=pauseTimeline
  $('previous').onclick=()=>seek(timeIndex-1)
  $('next').onclick=()=>seek(timeIndex+1)
  $('latest').onclick=()=>seek(frames.length-1)
  $('delta').onclick=frameDetails
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseTimeline()})
}
