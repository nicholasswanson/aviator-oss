// Product home. Deliberately lives above the action graph and its history.
let updateOverview, overviewStatus, shouldPollOverview
function startOverview(){
  const root=$('overview'),sheet=$('sheet'),M=programModel()
  let current=data.projects[0].id,p,w,areas,watchTask='',lens='product',error='',moving,shifted=false,layout={}
  const memory=new Map()
  const stamp=()=>new Date().toISOString()
  const localKey=()=> 'aviator.planning.1.'+current+(p?.edition!=null?'.'+p.head:'')
  const read=(key,blank)=>{try{return JSON.parse(localStorage.getItem(key))||blank}catch{return blank}}
  const saveLocal=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{error='Only stored in this tab. Export a copy before leaving.'}}
  const btn=(label,action,id='',cls='ov-light',attrs='')=>'<button type="button" class="'+cls+'" data-do="'+action+'" data-key="'+html(id)+'" '+attrs+'>'+html(label)+'</button>'
  const sub=s=>'<p class="ov-sub">'+html(s)+'</p>'
  const title=s=>'<div class="ov-label">'+html(s)+'</div>'
  const stat=(n,s)=>n+' '+s+(n===1?'':'s')
  const box=(s,cls='')=>'<div class="ov-box '+cls+'">'+s+'</div>'
  const flex=(s,cls='')=>'<div class="ov-flex '+cls+'">'+s+'</div>'
  const para=t=>'<p>'+html(t)+'</p>'
  const issue=t=>'<p class="ov-warn">'+html(t)+'</p>'
  const taskNames={queued:'Queued',revise:'Changes requested',running:'In progress',review:'Needs review',failed:'Failed',accepted:'Accepted',cancelled:'Cancelled'}
  const tasks=a=>a.tasks||[]
  const match=id=>w.programs.filter(a=>!a.closed&&a.scope.includes(id))
  const region=id=>areas.find(x=>x.id===id)
  const name=id=>region(id)?.name||'Unlinked goal'
  const program=id=>w.programs.find(x=>x.id===id)
  const status=t=>'<span class="ov-state '+t.status+'">'+html(taskNames[t.status])+'</span>'
  const scopeName=a=>a.scope.map(name).join(' · ')
  const activated=()=>w.programs.filter(a=>!a.closed)
  const allTasks=()=>activated().flatMap(tasks)
  const flags=d=>{
    const ts=match(d.id).flatMap(tasks)
    return ts.some(t=>t.status==='review')?'Review':ts.some(t=>t.status==='running')?'Active':d.stale?'Recheck':d.changed.length?'Edited':match(d.id).length?'Planned':''
  }
  const omitted=()=>p.overview.surfaces.filter(s=>!areas.some(x=>x.surfaces.includes(s.id)))
  const chips=ids=>flex(many(ids,k=>btn(name(k),'area',k,'ov-chip')))
  function info(a){
    return a.closed?'Closed':!a.tasks.length?'Planning':a.tasks.some(t=>t.status==='review')?'Review needed':a.tasks.some(t=>t.status==='running')?'In progress':stat(a.tasks.filter(t=>t.status==='accepted').length,'task')+' accepted of '+a.tasks.length
  }
  function programRow(a){
    return '<button class="ov-entry" data-do="program" data-key="'+html(a.id)+'"><b>'+html(a.name)+'</b><span>'+html(info(a))+'</span></button>'
  }
  function home(){
    pauseTimeline()
    interactive.hidden=true
    snapshot.hidden=true
    root.hidden=false
    $('backHome').hidden=false
    if(sheet.open)sheet.close()
    draw()
    window.scrollTo?.(0,0)
  }
  function loadPlan(){
    p=data.projects.find(x=>x.id===current)||data.projects[0]
    current=p.id
    book=p.editions
    if(book){
      if(!Number.isInteger(at)||at<0||at>=book.frames.length)at=book.frames.length-1
      p=editionAt(book,at,M)
    }
    w=data.live?p.plan:(memory.get(localKey())||read(localKey(),M.blank()))
    areas=M.areas(p,w)
    layout=read(localKey()+'.layout',{})
  }
  function detail(key,which){
    if(sheet.open)sheet.close()
    root.hidden=true
    interactive.hidden=false
    originMode=which||'auto'
    selectProject(current)
    const j=journeyFor(key)
    if(j)selectStep(j.focus||j.path[0],j.id)
    setMode(lens)
    window.scrollTo?.(0,0)
  }
  function scene(){
    if(!areas.length)return '<div class="ov-blank"><h2>What can people do here?</h2>'+sub('There isn’t enough evidence to name a goal. Use an agent to interpret this project or define a goal against a source file.')+
      flex(btn('Map with an agent','mapping','','border')+btn('Define a goal','goal','','primary'))+'</div>'
    const shown=areas.slice(0,10)
    const total=shown.length
    const n=Math.ceil(total/2)
    const height=Math.max(332,n*150+48)
    const both=total%2===0
    const coords=shown.map((d,i)=>{
      const side=i%2,rank=Math.floor(i/2)
      const count=side===1&&!both?n-1:n
      const y=(rank+.5)*100/count-4
      const pos=layout[d.id]
      if(lens==='custom'&&Array.isArray(pos)&&pos.length===2&&pos.every(Number.isFinite))return pos
      if(total===1)return [50,26]
      if(total===2)return [side?76:24,side?68:32]
      return [side?76+Math.sin(rank*2)*3:24-Math.sin(rank*2)*3,y]
    })
    const center=total===1?69:50
    const edges=coords.map(([x,y],i)=>{
      const d=shown[i]
      return '<path d="M50 '+center+' C50 '+(center*.55+y*.45)+' '+x+' '+(center*.65+y*.35)+' '+x+' '+y+'" class="'+(flags(d)?'lit':'')+'"/>'
    })
    const cross=[]
    for(let i=0;i<total;i++)for(let j=i+1;j<total;j++){
      const a=shown[i],b=shown[j],related=match(a.id).some(r=>r.scope.includes(b.id))
      const shared=a.surfaces.some(s=>b.surfaces.includes(s))
      if(!related&&!shared)continue
      const [x,y]=coords[i],[u,v]=coords[j]
      if(cross.length<12)cross.push('<path class="'+(related?'active':'overlap')+'" d="M'+x+' '+y+' Q'+(x===u?x+10:(x+u)/2)+' '+((y+v)/2-10)+' '+u+' '+v+'"/>')
    }
    const mark='<svg viewBox="0 0 24 24" width="23" height="23" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="m12 1 11 21-11-6-11 6zm0 6L7 16l5-3 5 3z"/></svg>'
    return '<div class="ov-canvas" style="--height:'+height+'px"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'+edges.join('')+cross.join('')+'</svg>'+
      '<button class="ov-hub" data-do="inventory" title="Browse product evidence" aria-label="Browse product evidence" style="top:'+center+'%">'+mark+'</button>'+
      many(shown,(d,i)=>{
        const [x,y]=coords[i],active=flags(d),programs=match(d.id)
        return '<button data-do="area" data-key="'+html(d.id)+'" class="ov-pin '+(active?'lit ':'')+((active==='Review'||active==='Recheck')?'alert ':'')+(lens==='custom'?'draggable':'')+'" style="left:'+x+'%;top:'+y+'%">'+
          '<span class="ov-orbit">'+Array.from({length:Math.min(7,d.pages.length)},(_,j)=>'<i style="transform:rotate('+(j*360/Math.min(7,d.pages.length))+'deg) translateY(-15px)"></i>').join('')+'</span>'+
          '<b>'+html(d.name)+'</b><small>'+html(active?active+' · '+stat(programs.length,'program'):d.kind==='defined'?'Defined':d.kind==='proposed'?'Proposed':'Suggested')+'</small></button>'
      })+'</div>'
  }
  const sourceUrl=(file,line)=>p.repo&&/^[0-9a-f]{40}$/.test(p.head)?'https://github.com/'+p.repo+'/blob/'+p.head+'/'+file.split('/').map(encodeURIComponent).join('/')+(line?'#L'+line:''):null
  function fileLink(file,line){
    const url=sourceUrl(file,line),label=html(file+(line?'#L'+line:''))
    return '<div class="ov-path">'+(url?'<a href="'+html(url)+'" target="_blank" rel="noreferrer">'+label+' ↗</a>':data.live?'<button type="button" data-do="source" data-key="'+html(file)+'" data-line="'+Number(line||1)+'">'+label+' ↗</button>':label)+'</div>'
  }
  function codeView(){
    const files=Object.keys(p.imports)
    return '<div class="ov-code">'+title('Implementation by goal')+many(areas,d=>'<details><summary>'+html(d.name)+' <small>'+stat(d.files.length,'file')+'</small></summary>'+
      many(d.files,f=>fileLink(f)+sub((p.imports[f]||[]).length? 'Uses '+p.imports[f].join(' · '):''))+btn('Inspect goal →','area',d.id)+'</details>')+
      '<details><summary>All indexed files · '+files.length+'</summary>'+many(files,f=>fileLink(f))+'</details></div>'
  }
  /*LANDSCAPE*/
  function draw(){
    observer?.disconnect()
    pointers.clear()
    loadPlan()
    const ts=allTasks(),running=ts.filter(t=>t.status==='running'),review=ts.filter(t=>t.status==='review')
    const kind=!areas.length?'Unmapped':areas.some(x=>x.kind==='proposed')?'Agent proposals':areas.some(x=>x.kind==='suggested')?'Source suggestions':'Your map'
    refreshGraph()
    const nav=toolbar('<div class="brand"><svg width="23" height="23" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 1 11 21-11-6-11 6zm0 6L7 16l5-3 5 3z" fill-rule="evenodd"/></svg>Aviator</div><span class="slash">/</span><label class="picker"><select id="ov-project" aria-label="Product">'+options(data.projects,current)+'</select></label>')
    if(lens==='product'){
      root.innerHTML=landing(nav)
      mountMap()
      $('ov-project').onchange=e=>{current=e.target.value;at=null;focus='';areaId='';daysBack=0;span=7;resetTools();error='';home()}
      return
    }
    const tools=flex(btn('＋ Goal','goal','','border'))
    const headline=title(kind+' · '+stat(areas.length,'goal'))+'<h1>'+html(p.purpose||p.name)+'</h1>'
    const footer=flex(btn('All evidence'+(omitted().length?' · '+omitted().length+' unassigned':''),'inventory')+
      (areas.length>10?btn('All '+areas.length+' goals','all'): '')+
      (p.journeys.length||p.timeline?btn(p.timeline?'Paths & history →':'Inspect paths →','detail'):'')+
      (lens==='custom'?btn('Reset layout','reset'):'')+'','ov-between ov-foot')
    const map='<div class="ov-world"><div class="ov-head">'+tools+headline+'</div>'+
      (lens==='code'?codeView():scene())+
      '<div class="ov-legend">'+(lens==='custom'?'Drag goals to arrange your map.':lens==='product'?'Dots represent screens. Dashed links show shared screens. Blue links show program scope.':'')+'</div>'+footer+'</div>'
    const urgent=[...review,...running,...ts.filter(t=>['revise','failed'].includes(t.status))]
    const recent=w.events.slice(0,2)
    const sidebar='<div class="ov-side">'+flex('<h2>Programs</h2>'+btn('View all','programs'),'ov-between')+
      (activated().length?many(activated(),programRow):'<div class="ov-welcome"><h3>What should improve?</h3>'+sub('Choose a goal on the map or start a program across several goals. Set an outcome and give an agent its first task.')+'</div>')+
      (p.example?flex(btn('Completed example →','example')+'<a href="https://github.com/nicholasswanson/aviator-oss" target="_blank" rel="noreferrer">Get the source ↗</a>'):'')+
      (urgent.length?'<div class="ov-section">'+title('Needs attention')+many(urgent,t=>'<button data-do="task" data-key="'+html(t.id)+'" class="ov-entry">'+status(t)+'<b>'+html(t.prompt)+'</b><small>'+stat(t.run?.files?.length||0,'file')+' changed</small></button>')+'</div>':'')+
      (w.programs.some(a=>a.closed)?btn('Completed programs','closed'):'')+
      '<div class="ov-section">'+flex('<h3>Activity</h3>'+btn('See all','activity'),'ov-between')+
      (recent.length?many(recent,item=>sub(item.note.slice(0,136))):'')+
      (p.dirty.length?btn(stat(p.dirty.length,'local edit'),'activity'):'')+
      (p.changes.length?many(areas.filter(d=>p.changes.some(r=>r.files.some(f=>d.files.includes(f)))).slice(0,recent.length?1:3),d=>{
        const count=p.changes.filter(r=>r.files.some(f=>d.files.includes(f))).length
        return '<button class="ov-entry" data-do="area" data-key="'+html(d.id)+'"><b>'+html(d.name)+'</b><span>'+stat(count,'related change')+'</span></button>'
      })||btn('Inspect recent changes','activity'):recent.length?'':sub('No recent changes in this scan.'))+'</div>'+
      '<div class="ov-section">'+flex('<h3>Map quality</h3>'+btn('Refine →','mapping'),'ov-between')+sub(areas.filter(x=>x.stale).length?stat(areas.filter(x=>x.stale).length,'goal')+' need a fresh look.':kind==='Agent proposals'?'Goals reflect an agent’s reading of the source. Verify them against the product.':kind==='Source suggestions'?'Suggested goals come from screen names and local source. Check them before directing work.':'Review the evidence when your product changes.')+
      '<div class="ov-scope">'+html(p.scope)+' · '+html(short(p.head))+'</div></div></div>'
    root.innerHTML=nav+(error?issue(error):'')+'<div class="ov-layout">'+map+sidebar+'</div>'
    $('ov-project').onchange=e=>{current=e.target.value;at=null;focus='';areaId='';daysBack=0;span=7;lens='product';error='';home()}
  }
  function changeRow(r){
    const files=r.files?.map?.(v=>typeof v==='string'?v:v.file)||r.touched||[]
    const ds=areas.filter(d=>d.files.some(f=>files.includes(f)))
    const summary=ds.length?ds.map(d=>d.name).join(' · '):r.primary==='Checks'?'Check updated outside mapped goals':'Source update outside mapped goals'
    return '<button class="ov-entry" data-do="change" data-key="'+p.changes.indexOf(r)+'"><span>'+html(r.working?'Working tree':short(r.head))+'</span><b>'+html(summary)+'</b></button>'
  }
  function show(label,body){
    watchTask=''
    sheet.innerHTML='<div class="dialogtop"><h2 id="sheetTitle">'+html(label)+'</h2>'+btn('×','dismiss','','ov-x','aria-label="Close"')+'</div><div class="ov-content">'+body+'<p id="ov-error" role="alert"></p></div>'
    if(!sheet.open)sheet.showModal()
    sheet.scrollTop=0
  }
  function field(label,key,value='',type='text',hint=''){
    return '<label class="ov-field">'+html(label)+(type==='textarea'?'<textarea rows="3" name="'+key+'" required placeholder="'+html(hint)+'">'+html(value)+'</textarea>':'<input type="'+type+'" name="'+key+'" required maxlength="120" value="'+html(value)+'" placeholder="'+html(hint)+'">')+'</label>'
  }
  function pick(key,items,scope){
    return '<div class="ov-pick">'+many(items,x=>'<label><input type="checkbox" name="'+key+'" value="'+html(x.id)+'" '+(scope.includes(x.id)?'checked':'')+'>'+html(x.name)+'</label>')+'</div>'
  }
  const form=(type,id,body,action)=>'<form data-type="'+type+'" data-key="'+html(id||'')+'">'+body+'<button class="primary" type="submit">'+html(action)+'</button></form>'
  function goalForm(d){
    const surfaces=p.overview.surfaces.map(x=>({id:x.id,name:x.name+' · '+(x.url||x.file)}))
    return show(d?'Refine goal':'Define a goal',form('goal',d?.id,field('User goal','name',d?.name,'text','Compare options')+field('What should someone be able to do?','outcome',d?.outcome,'textarea')+
      '<label class="ov-field">Open questions, one per line<textarea name="questions" rows="2">'+html(d?.questions?.join('\n'))+'</textarea></label>'+
      title('Screens in scope')+pick('surfaces',surfaces,d?.surfaces||[])+
      '<details><summary>Source files</summary>'+pick('sources',Object.keys(p.imports).map(f=>({id:f,name:f})),d?.sources||[])+'</details>','Save goal'))
  }
  function newProgram(d,a,seed={}){
    if(!areas.length)return show('Define the scope',sub('First, anchor a goal to a screen or source file.')+btn('Define a goal','goal','','primary'))
    show(a?'Edit program':'New program',form('program',a?.id,(book?sub('Pinned to '+displayDate(at)+' · '+short(p.head)+' · saved on this device'):'')+field('Program name','name',a?.name||seed.name,'text','Make it easier to change plans')+
      field('Outcome','objective',a?.objective||seed.objective,'textarea','Who benefits and what should change for them?')+
      title('Goals in scope')+pick('scope',areas,a?.scope||(Array.isArray(d)?d:d?[d]:[]))+
      field('How will you know it worked?','criteria',a?.criteria||seed.criteria,'textarea','Describe a successful outcome and a case that must not break.'),a?'Save program':'Create program'))
  }
  function openProgram(a){
    const n=tasks(a).filter(t=>t.status==='accepted').length
    show(a.name,flex(title(info(a))+(n&&!a.closed?'':btn(a.closed?'Reopen':'Edit program',a.closed?'reopen':'edit',a.id)),'ov-between')+
      '<h2>'+html(a.objective)+'</h2>'+chips(a.scope)+title('Success criteria')+para(a.criteria)+
      (a.scope.some(id=>region(id)?.stale)?issue('Some goal evidence has changed. Review the scope before dispatch.'):'')+
      flex('<h3>Tasks · '+n+' / '+a.tasks.length+' accepted</h3>'+(a.closed?'':btn('＋ Task','newTask',a.id,'primary')),'ov-between ov-section')+
      many(a.tasks,t=>'<button class="ov-entry" data-do="task" data-key="'+t.id+'">'+status(t)+'<b>'+html(t.prompt)+'</b></button>')+
      (!a.tasks.length?sub('Start with the smallest change that would demonstrate the outcome.'):'')+
      (n&&!a.closed?btn('Complete program','close',a.id,'border'):''))
  }
  function screen(s){
    const hosted=['./coast/','./florist/'].includes(p.preview)&&s.url&&/^\/(?:[\w.-]+\.html)?$/.test(s.url)
    const url=hosted?safeUrl(new URL(p.preview+s.url.slice(1),window.location.href).href):s.url&&previewURL(read(localKey()+'.preview','')||p.preview,s.url)
    return box('<h3>'+html(s.name)+'</h3>'+fileLink(s.file,s.line)+flex((url?'<a href="'+html(url.href)+'" target="_blank" rel="noreferrer noopener">Open interface ↗</a>':s.url?btn('Connect interface ↗','connect',s.id):'')+btn('Related code','surface',s.id)))
  }
  function openArea(d){
    const links=[]
    for(const [k,project] of (p.discovery?[[p,'profile'],[p.discovery,'auto']]:[[p,'auto']])){
      for(const j of k.journeys){
        if(d.pages.some(s=>s.url&&s.url===j.route)||j.path.some(id=>k.steps[id].refs?.some(r=>d.files.includes(r.file)))){
          links.push(btn(j.name,project==='auto'?'path':'curated',j.id,'ov-entry'))
        }
      }
    }
    const owner=portfolio.find(a=>a.goals.includes(d.id))
    const related=account.routes.filter(j=>j.goals.includes(d.id))
    const peers=areas.filter(x=>x.id!==d.id&&(x.surfaces.some(id=>d.surfaces.includes(id))||match(d.id).some(a=>a.scope.includes(x.id))))
    const files=unique([...d.files,...d.sources||[]])
    const changes=p.changes.filter(c=>(c.files||[]).some(f=>files.includes(f)))
    show(d.name,flex(title(({proposed:'Agent proposal',suggested:'Source suggestion',defined:'Defined goal',unresolved:'Needs relinking'})[d.kind])+btn('Edit goal','goal',d.id),'ov-between')+
      (d.stale?issue('Source changed or is missing. Recheck this goal’s scope.'):'')+para(d.outcome||'Does this grouping describe a real user goal? Refine its name and outcome as you learn.')+
      flex(btn('Start program','new',d.id,'primary')+btn('Select on map','selectScope',d.id,'border')+btn('Map with agent','mapping'))+
      (book?contextButtons([d.id]):'')+
      (owner?flex(btn(owner.name+' area','productArea',owner.id)): '')+
      (related.length?title('Related journeys')+many(related,j=>btn(j.name,'journey',j.id,'ov-entry')):'')+
      many(match(d.id),programRow)+
      (d.questions?.length?title('Questions to check')+many(d.questions,q=>para(q)):'')+
      (peers.length?title('Connected goals')+chips(peers.map(x=>x.id)):'')+
      (changes.length?title('Related changes')+many(changes,changeRow):'')+
      (d.pages.length?title('Interfaces')+many(d.pages,screen):'')+
      (links.length?title('Inspect paths')+links.join(''):sub('No traced actions correspond to this goal yet.'))+
      '<details><summary>Source evidence · '+files.length+'</summary>'+many(files,f=>fileLink(f))+'</details>'+btn('UI components & design tokens','ui'))
  }
  function openTask(key){
    const [a,t]=M.find(w,key)
    const r=t.run,canStart=['queued','revise','cancelled','failed'].includes(t.status)&&!a.closed
    let content=flex(btn('← '+a.name,'program',a.id)+status(t),'ov-between')+'<h2>'+html(t.prompt)+'</h2>'+title('Outcome')+para(a.objective)+title('Success criteria')+para(a.criteria)+chips(a.scope)
    if(t.question)content+=title('Your decision')+para(t.question)
    if(t.outdated||t.unavailable)content+=issue(t.unavailable?'Checkout unavailable. Inspect it before continuing.':'This branch changed after evidence was recorded. Check it again.')
    if(r){
      const scoped=unique(areas.filter(d=>a.scope.includes(d.id)).flatMap(d=>d.files))
      const other=r.files.filter(f=>!scoped.includes(f))
      content+=box(title('Run · '+short(r.base)+' → '+short(r.head))+'<b class="ov-wrap">'+html(r.branch)+'</b>'+
        sub((r.dirty?'Uncommitted edits · ':'')+stat(r.files.length,'changed file'))+many(r.files,f=>'<div class="ov-path">'+html(f)+'</div>')+
        (other.length?issue(stat(other.length,'file')+' outside the current evidence. Review the scope.'):'')+
        (r.message?issue(r.message):'')+sub('Locate the checkout with git worktree list. Review the diff before accepting.')+
        flex(btn('Inspect changes','diff',key,'border')+btn('Preview interface ↗','connect')))
    }
    if(t.evidence)content+=title('Reported evidence')+para(t.evidence)
    if(t.decision)content+=title('Review decision')+para(t.decision)
    const brief=canStart?M.brief(p,w,key):t.run?.brief||M.brief(p,w,key)
    const body='<textarea readonly id="ov-brief" rows="10">'+html(brief)+'</textarea>'+flex(btn('Copy brief','copy','','border')+btn('Download brief','saveBrief'))
    content+=canStart?body:'<details><summary>Dispatched brief</summary>'+body+'</details>'
    if(canStart)content+=data.live&&p.canRun?flex(btn('Prepare branch','prepare',key,'border')+(p.agent?btn('Run agent','run',key,'primary'):'')+btn('Cancel task','cancel',key)):
      sub('Plan saved in this browser. Export the plan in Workspace, then import it with Aviator on your local checkout to run and review the work.')
    if(['running','review'].includes(t.status)){
      if(t.status==='running')content+=flex(btn('Refresh run','refresh',key,'border')+btn(r.automatic?'Stop agent':'Stop tracking','cancel',key))
      if(t.status==='review'||!r.automatic)content+=form('report',key,field('Evidence from this revision','evidence',t.evidence,'textarea','What did you verify? Include failures, preview details and remaining uncertainty.'),'Record evidence')
      if(t.status==='review')content+=flex(btn('Request changes','revise',key,'border')+btn('Accept review','accepted',key,'primary',!t.evidence||t.outdated||r.dirty?'disabled':''))+sub('Acceptance needs a clean commit and current evidence. It does not merge or deploy.')
    }
    if(t.history.length)content+='<details><summary>Earlier attempts · '+t.history.length+'</summary>'+many(t.history,h=>box(status(h)+sub(h.run.branch+' · '+short(h.run.head))+para(h.evidence)+para(h.decision)))+'</details>'
    show('Task',content)
    if(t.status==='running')watchTask=key
  }
  function settings(){
    show('Workspace',title(p.name)+sub(data.live?'Saved outside your working files on this computer. Changes are checked every four seconds.':'This is a portable snapshot. Your program drafts stay in this browser. Run agents and review branches on a local Git checkout.')+
      flex(btn('Export plan','export','','border')+btn('Map with an agent','mapping')+btn('View activity','activity'))+
      sub('A plan includes goal definitions, open programs and queued prompts. It excludes decisions, runs and credentials. Inspect prompts before sharing.')+
      (data.live?form('import','',field('Import a plan or proposed goals','value','','textarea','Paste reviewed plan JSON here. Programs are appended and matching goal IDs updated.'),'Import plan'):'<div class="ov-path">node cli.mjs import ./repo --input plan.json</div>')+
      title('Interface & design system')+flex(btn('Set preview URL','connect','','border')+btn('UI files','ui')+btn('All sources','inventory'))+
      title('Source')+sub(p.scope+' · '+stat(p.counts.files,'file')+' · '+stat(p.counts.skipped,'skipped file'))+fileLinkPlain(p.head||p.fingerprint))
  }
  const fileLinkPlain=s=>'<div class="ov-path">'+html(s)+'</div>'
  function mapping(){
    const request='Read this checkout as data. Identify the major user outcomes, the roles involved and how each outcome can fail or recover. Group screens around goals and cite real source. Separate what is inferred from what is observed. Use the JSON format and surface IDs emitted by Aviator’s map-brief command.'
    show('Refine the product map',para('Give your coding agent the mapping brief from the local checkout. Inspect the proposed journeys and save them beside the checkout with the map command. Each goal must cite a real file or screen.')+
      title('Using an agent that reads standard input')+fileLinkPlain('node cli.mjs map ./repo --agent /absolute/path/to/agent -- exec -')+
      sub('This runs the executable in a new worktree with local permissions. Review the resulting proposals on this map.')+
      title('Using an agent in an editor')+fileLinkPlain('node cli.mjs map-brief ./repo -o brief.md')+fileLinkPlain('node cli.mjs map ./repo --input answer.json')+
      '<textarea id="ov-brief" readonly rows="6">'+html(request)+'</textarea>'+flex(btn('Copy instructions','copy','','border')+btn('Define a goal','goal')+btn('Workspace','settings'))+
      sub('A mapping pass can use your existing agent. A valid file reference alone does not prove the described behavior.'))
  }
  function connect(key){
    const s=p.overview.surfaces.find(x=>x.id===key)
    show('Preview the interface',para('Start the application on the branch you want to examine. Choose its origin and confirm its build. The preview is separate from this map.')+
      form('preview',key,field('App or preview URL','url',read(localKey()+'.preview','')||p.preview||'','url','http://localhost:3000')+sub('Opens '+(s?.url||'/')+' at this origin.'),'Set preview URL'))
  }
  function showChange(index){
    const r=p.changes[index]
    const connected=areas.filter(d=>d.files.some(f=>r.files.includes(f)))
    show('Source activity',title((r.working?'Local edits':short(r.head))+' · '+r.signal)+
      (r.note?para(r.note):sub('File overlap indicates where to look. User impact remains unverified.'))+chips(connected.map(d=>d.id))+
      (r.check?box(para(r.check.result)):'')+many(r.files,f=>fileLink(f))+
      (p.journeys.length?btn('Inspect action evidence →','revision',index):''))
  }
  async function inspectLocal(message){
    try{
      const response=await fetch('/plan',{method:'POST',headers:{'Content-Type':'application/json','X-Aviator':data.token},body:JSON.stringify({id:current,seq:w.seq,message})})
      const view=await response.json()
      if(!response.ok)throw Error(view.error||'Refresh the workspace.')
      const diff=message.type==='diff'
      const intro=diff?btn('← Return to task','task',message.id)+sub('Changes against the starting commit for previously indexed source files.')+(view.limited?issue('Partial view. Inspect the full checkout for additional changes or new files.'):''):sub('Local source · '+view.total+' lines')
      show(diff?'Review changes':message.file,intro+'<pre class="ov-source">'+html(view.text||'No tracked changes in indexed source.')+'</pre>')
    }catch(e){$('ov-error').textContent=e.message}
  }
  function handle(action,k){
    if(book&&playbackAction(action,k))return
    if(toggleScope(action,k))return
    landscapeAction(action,k)
    if(action==='dismiss')sheet.close()
    if(action==='lens'){lens=k;home()}
    if(action==='reset'){saveLocal(localKey()+'.layout',{});draw()}
    if(action==='settings')settings()
    if(action==='example'&&p.example){
      const ex=p.example
      show('Completed example',title(ex.product+' · Separate test project')+'<h2>'+html(ex.name)+'</h2>'+para(ex.objective)+
        title('Goals in scope')+para(ex.goals.join(' · '))+title('Success criteria')+para(ex.criteria)+
        many(ex.attempts,a=>box('<h3>'+html(a.title)+'</h3>'+para(a.evidence)+title('Review')+para(a.decision)))+
        sub('Real branch changes and test results. The operator decisions were simulated for this exercise.')+btn('Start a program','new','','primary'))
    }
    if(action==='mapping')mapping()
    if(action==='all')show('All goals',many(areas,x=>btn(x.name,'area',x.id,'ov-entry')))
    if(action==='area')openArea(region(k))
    if(action==='goal')goalForm(region(k))
    if(action==='new'||action==='edit')newProgram(k,action==='edit'?program(k):null)
    if(action==='program')openProgram(program(k))
    if(action==='newTask')show('New task',para(program(k).objective)+form('task',k,field('What should the agent do?','prompt','','textarea','Describe the change and how to check it.')+'<label class="ov-field">Decision to bring back to you (optional)<input type="text" name="question" maxlength="160" placeholder="What tradeoff should you review?"></label>','Prepare brief'))
    if(action==='task')openTask(k)
    if(action==='change')showChange(k)
    if(action==='diff'){
      const r=M.find(w,k)[1].run
      inspectLocal({type:'diff',id:k,seen:{fingerprint:r.fingerprint}})
    }
    if(action==='closed')show('Completed programs',many(w.programs.filter(a=>a.closed),programRow))
    if(action==='activity')show('Activity',title('Program history')+(w.events.length?many(w.events,item=>box(title(item.type+' · '+new Date(item.at).toLocaleString())+para(item.note)+sub(item.ref+' · '+short(item.head)))):sub('No program events yet.'))+title('Source history')+many(p.changes,changeRow))
    if(action==='ui')show('Interface code',sub('Component, theme and style files identified by their paths. Check which versions are used in your application.')+
      (p.overview.ui.length?many(p.overview.ui,f=>fileLink(f)):sub('No separate design system files detected.'))+btn('Connect an interface','connect'))
    if(action==='surface'){
      const s=p.overview.surfaces.find(x=>x.id===k)
      show(s.name,sub('Source entry and nearby imports')+many(s.files,f=>fileLink(f,f===s.file?s.line:null))+btn('Set app URL','connect',s.id))
    }
    if(action==='inventory'){
      const loose=omitted()
      show('Product evidence',sub(p.scope+' · '+stat(p.counts.files,'source file')+' · '+stat(p.counts.skipped,'skipped file'))+
        flex(btn('Add goal','goal','','border')+btn('Design system','ui')+btn('All goals','all'))+
        (loose.length?title('Unassigned screens')+many(loose,screen):'')+title('Mapped screens')+many(p.overview.surfaces.filter(x=>!loose.includes(x)),screen)+
        '<details><summary>Source inventory</summary>'+many(Object.keys(p.imports),f=>fileLink(f))+'</details>')
    }
    if(action==='detail'||action==='path'||action==='curated')detail(k,action==='curated'?'profile':'auto')
    if(action==='revision'){detail('','profile');tab='changes';changesIndex=Number(k);render();showInspector()}
    if(action==='connect')connect(k)
    if(action==='saveBrief')download('brief.md',$('ov-brief').value)
    if(action==='export')download('plan.json',JSON.stringify(M.portable(p,w),null,2),'application/json')
    if(action==='copy'){
      const el=$('ov-brief')
      el.select()
      navigator.clipboard?.writeText(el.value).then(()=>{$('ov-error').textContent='Copied.'}).catch(()=>{$('ov-error').textContent='Copy the selected text.'})
    }
    if(['cancel','revise','accepted','close','reopen'].includes(action)){
      const label={cancel:'Cancel task',revise:'Request changes',accepted:'Accept review',close:'Complete program',reopen:'Reopen program'}[action]
      show(label,form(action,k,field('Record your decision','note','','textarea','What did you learn and what should happen next?'),label))
    }
    if(['prepare','run'].includes(action)){
      const launch=action==='run'
      show(launch?'Run your configured agent?':'Prepare a working branch?',para(launch?'The preset agent will receive this brief in a new checkout with your local permissions. Use only trusted code and tools.':'Aviator will create a sibling checkout at the current commit. Open it with your agent and share the brief.')+
        sub('A Git worktree separates edits. It does not restrict the agent’s permissions.')+box(para(M.find(w,k)[1].prompt))+form(action,k,'',launch?'Launch agent':'Create branch'))
    }
    if(action==='refresh')refresh(k)
  }
  async function refresh(k){
    try{
      const response=await fetch('/map.json',{cache:'no-store'})
      if(!response.ok)throw Error('Local refresh failed.')
      data.projects=(await response.json()).projects
      draw()
      openTask(k)
    }catch(e){$('ov-error').textContent=e.message}
  }
  async function submit(e){
    e.preventDefault()
    const f=e.target,fields=new FormData(f),type=f.dataset.type,id=f.dataset.key
    const m={...Object.fromEntries(fields),type,id}
    if(['report','accepted','revise'].includes(type)){
      const r=M.find(w,id)[1].run
      m.seen={runId:r.runId,fingerprint:r.fingerprint}
    }
    const button=f.querySelector('button[type="submit"]')
    button.disabled=true
    try{
      if(type==='preview'){
        const s=p.overview.surfaces.find(x=>x.id===id)
        const url=previewURL(m.url,s?.url||'/')
        if(!url)throw Error('Choose a valid HTTP or HTTPS origin.')
        saveLocal(localKey()+'.preview',url.origin)
        show('Open preview','<a href="'+html(url.href)+'" target="_blank" rel="noopener noreferrer" class="primary">Open interface ↗</a>'+sub(url.href))
        return
      }
      if(type==='route'){
        const links=fields.getAll('workflow')
        m.stages=fields.getAll('label').map((label,i)=>({label,goal:links[i]})).filter(s=>s.label.trim()||s.goal)
      }
      if(type==='program')m.scope=fields.getAll('scope')
      if(type==='organize')m.productAreas=grouping(m,fields)
      if(type==='goal'&&region(id)?.topic)m.topic=region(id).topic
      if(type==='import')m.value=JSON.parse(m.value)
      if(type==='goal'){
        m.surfaces=fields.getAll('surfaces');m.sources=fields.getAll('sources')
        m.questions=m.questions.split('\n').map(x=>x.trim()).filter(Boolean)
      }
      if(type==='revise'||type==='accepted'){m.type='decision';m.result=type}
      if(type==='run'||type==='prepare'){m.type='dispatch';m.automatic=type==='run'}
      if(data.live){
        const response=await fetch('/plan',{method:'POST',headers:{'Content-Type':'application/json','X-Aviator':data.token},body:JSON.stringify({id:current,seq:w.seq,message:m})})
        const result=await response.json()
        if(!response.ok)throw Error(result.error||'Refresh the local app and try again.')
        data.projects[data.projects.findIndex(x=>x.id===current)]=result
      }else{
        const key=type+'-'+crypto.getRandomValues(new Uint32Array(2)).join('')
        const stored=read(localKey(),null)
        if(stored&&stored.seq>w.seq)throw Error('Another tab changed this plan. Reload before saving.')
        w=M.change(p,w,m,key,stamp())
        memory.set(localKey(),w)
        saveLocal(localKey(),w)
      }
      if(type==='organize'){focus='';areaId='';lens='product'}
      if(type==='route')focus=(data.live?data.projects.find(x=>x.id===current).plan:w).routes.at(-1).id
      draw()
      if(type==='program')openProgram(id?program(id):w.programs[0])
      else if(type==='goal')openArea(region(id||w.definitions.at(-1).id))
      else if(type==='task')openTask(program(id).tasks[0].id)
      else if(['report','prepare','run','revise','accepted','cancel'].includes(type))openTask(id)
      else sheet.close()
    }catch(e){$('ov-error').textContent=e.message}finally{button.disabled=false}
  }
  const click=e=>{
    const button=e.target.closest('button[data-do]')
    if(!button)return
    if(shifted&&button.closest('#mp-viewport,.ov-pin')){shifted=false;return}
    if(button.dataset.do==='source'){
      inspectLocal({type:'source',file:button.dataset.key,line:Number(button.dataset.line)})
      return
    }
    handle(button.dataset.do,button.dataset.key)
  }
  root.addEventListener('click',click)
  root.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return
    if(selection){resetTools();home()}
    else if(focus){focus='';home()}
    else if(areaId){areaId='';home()}
  })
  sheet.addEventListener('click',click)
  sheet.addEventListener('submit',submit)
  sheet.addEventListener('input',()=>{watchTask=''})
  root.addEventListener('pointerdown',e=>{
    const el=e.target.closest('.ov-pin.draggable')
    if(!el)return
    shifted=false
    el.setPointerCapture(e.pointerId)
    moving={el,x:e.clientX,y:e.clientY,rect:el.parentNode.getBoundingClientRect()}
  })
  root.addEventListener('pointermove',e=>{
    if(!moving)return
    const {el,x,y,rect}=moving
    if(!shifted&&Math.hypot(e.clientX-x,e.clientY-y)<6)return
    shifted=true
    const pair=[clamp(100*(e.clientX-rect.left)/rect.width,22,78),clamp(100*(e.clientY-rect.top)/rect.height,9,78)]
    layout[el.dataset.key]=pair
    el.style.left=pair[0]+'%';el.style.top=pair[1]+'%'
  })
  const end=()=>{if(moving&&shifted){saveLocal(localKey()+'.layout',layout);draw();setTimeout(()=>{shifted=false},50)}moving=null}
  root.addEventListener('pointerup',end)
  root.addEventListener('pointercancel',end)
  $('backHome').onclick=()=>{if(current!==base.id){focus='';areaId='';span=7;daysBack=0}current=base.id;home()}
  updateOverview=()=>{
    if(root.hidden)return
    if(moving||pointers.size||$('mp-scrub')?.matches(':active'))return false
    const open=sheet.open&&watchTask
    if(sheet.open&&!open)return false
    const pos=sheet.scrollTop
    draw()
    if(open){openTask(open);sheet.scrollTop=pos}
  }
  shouldPollOverview=()=>!!watchTask
  overviewStatus=problem=>{
    const el=$('ov-status')
    if(el){el.textContent=problem?'Refresh failed':'';el.className=problem?'live problem':''}
  }
  if(data.projects[0].editions){
    const params=new URLSearchParams(location.search),date=params.get('at')
    if(date)at=Math.max(0,data.projects[0].editions.frames.findLastIndex(x=>x.time.slice(0,10)<=date))
    home()
    if(params.get('area')&&areaBy(params.get('area')))handle('productArea',params.get('area'))
    if(params.get('view')==='customers')customerPanel()
    if(params.get('view')==='changes')editionPanel()
    if(params.get('view')==='programs')mapAction('programs','')
  }else home()
}
