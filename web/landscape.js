// This view shares the overview's plan editor, dialogue and event handlers.
  let account,focus='',span=7
  const routeBy=id=>account.routes.find(j=>j.id===id)
  function pathMap(j,compact=false){
    const n=j.stages.length
    const rows=account.rows
    const points=j.stages.map((s,i)=>{
      const x=100*(i+.5)/n,y=(compact?34:43)-(compact?13:18)*Math.sin(i*1.8-.34)
      // If a workflow repeats, label it once on the path.
      const marks=rows.flatMap((x,k)=>x.goals?.includes(s.goal)&&(!x.journey||x.journey===j.id)&&
        j.stages.findIndex(v=>v.goal===s.goal)===i?[k]:[])
      return {...s,x,y,marks}
    })
    const segs=points.map((s,i)=>{
      const prev=points[i-1]||{x:-3,y:s.y+8}
      const mid=(s.x+prev.x)/2
      return 'M'+prev.x+' '+prev.y+' C'+mid+' '+prev.y+' '+mid+' '+s.y+' '+s.x+' '+s.y
    }).join(' ')
    return '<div class="la-plane'+(compact?' la-mini':'')+'" role="group" aria-label="'+html(j.name)+'"><div class="la-chart"  style="--n:'+n+'"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'+
      '<path d="'+segs+'" class="la-trail"/><path d="'+segs+'" class="la-edge"/></svg>'+
      many(points,s=>'<button class="la-point" data-do="area" data-key="'+html(s.goal)+'" style="left:'+s.x+'%;top:'+s.y+'%">'+
        '<span class="la-node tint'+s.marks[0]+'">'+many(s.marks.slice(1),i=>'<i class="la-dot tint'+i+'"></i>')+'</span><span class="la-name">'+html(s.label)+'</span></button>')+
      '</div></div>'
  }
  function landing(nav){
    const after=span===0?read(localKey()+'.read',0):0
    const r=account=returnModel(p,w,areas,{focus,days:span||7,after})
    const j=r.first
    const multi=r.routes.length>1&&!r.selected
    const shown=multi?r.routes.slice().sort((a,b)=>Number(b.id===j.id)-Number(a.id===j.id)).slice(0,2):[j]
    const headline=multi?p.reading?.purpose||p.purpose||j.name:j?.name
    const period=(r.demo?(span===7?'Example week':'Example'):r.live?'Local history':r.source.asOf?'Snapshot':'Export')
    const summary=many(r.rows,(x,i)=>{
      const other=j&&x.goals&&!shown.some(v=>r.highlights(v,[x]).length)
      return '<button class="la-story tint'+i+'" data-do="story" data-key="'+i+'">'+
        '<span class="la-cap"><i class="la-dot"></i>'+html((other?'Also · ':'')+x.label)+
        (r.extra[i]?'<em>+'+r.extra[i]+'</em>':'')+'<span class="la-chevron">↗</span></span>'+
        '<span class="la-text">'+html(x.text)+'</span>'+(x.detail?'<span class="la-detail">'+html(x.detail)+'</span>':'')+'</button>'
    })
    const menu=flex(btn('Product','lens','product','la-selected')+btn('Code','lens','code')+btn('Custom','lens','custom'),'la-lenses')
    const world='<div class="la-world">'+flex((r.selected?btn('← All journeys','unfocus','','la-date'):btn(period+' · '+(after?'Since review':r.range)+' ⌄','period','','la-date'))+
         btn('＋ New program',multi?'choose':'start',j?.id,'primary'),'ov-between la-toolbar')+
      '<div class="la-grid"><div class="la-intro">'+
        (j?'<div class="ov-label">'+(r.selected?'Journey · '+r.range:multi?'Product · '+r.routes.length+' journeys':j.owned?'Your journey':'Product journey')+'</div>'+
        '<h1>'+html(headline)+'</h1>'+(multi?many(shown,v=>pathMap(v,true))+(r.routes.length>2?btn('View all '+r.routes.length+' journeys','chooseJourney'):''):'<p class="la-aim">'+html(j.outcome)+'</p>'+pathMap(j)):
        '<h1>'+html(p.purpose||p.name)+'</h1>'+para('Group workflows by the outcome someone is trying to reach.')+flex(btn('Map with an agent','mapping','','primary')+
          (areas.length?btn('Define journey','route','','border'):btn('Define goal','goal','','border'))))+
        '</div><div class="la-stories">'+summary+'</div></div></div>'
    const switcher=j?many(r.routes,v=>{
      const states=[r.changes,r.tasks,[...r.attention,...r.checks]].map(xs=>r.highlights(v,xs).length)
      return '<button class="la-link" data-do="journey" data-key="'+html(v.id)+'"><b>'+html(v.name)+'</b><span>'+
        many(states,(n,i)=>n?'<i class="la-dot tint'+i+'"></i>':'')+'<span>→</span></span></button>'
    }):''
    const mapControls=flex(btn('All workflows','all')+btn('＋ Goal','goal')+btn('＋ Journey','route')+btn('Map with an agent','mapping')+
      (p.journeys.length||p.timeline?btn(p.timeline?'Paths & history →':'Inspect paths →','detail'):''))
    return nav+(error?issue(error):'')+world+
      '<div class="la-base">'+flex(menu+flex(btn('Changes','history')+btn('Activity','activity')+btn('Evidence','inventory')+btn('Design system','ui')),'ov-between la-tools')+
      '<div class="la-grid"><div>'+flex('<h2>Journeys</h2>'+(j?btn('Edit journey','route',j.id):''),'ov-between')+switcher+
      mapControls+sub((j&&!j.owned?'Proposed from source. ':'')+(areas.some(x=>x.stale)?'Source changed. Recheck linked workflows. ':'')+
      (r.partial?'History is partial. ':'')+(r.source.scope||'Check the product before relying on a proposal.'))+'</div>'+
      '<div>'+flex('<h2>Programs</h2>'+btn('＋ New program','new','','border'),'ov-between')+
      (activated().length?many(activated(),programRow):sub('Choose a journey, define what should change and brief your agent.'))+
      flex((w.programs.some(a=>a.closed)?btn('Completed programs','closed'):'')+
      (p.example?btn('Completed example →','example')+'<a href="https://github.com/nicholasswanson/aviator-oss" target="_blank" rel="noreferrer">Get the source ↗</a>':''))+
      '</div></div></div>'
  }
  function routeForm(j){
    if(!areas.length)return goalForm()
    const choices=[{id:'',name:'Choose workflow'},...areas]
    show(j?'Edit journey':'Define a journey',form('route',j?.id,field('Journey name','name',j?.name,'text','From discovering a title to finishing a book')+
      field('What is the person trying to achieve?','outcome',j?.outcome,'textarea')+title('Stages in order')+sub('Connect at least two stages to existing workflows. Clear both fields to remove a stage.')+
      many(Array.from({length:10}),(_,i)=>{
        const s=j?.stages[i]
        return (i===5?'<details><summary>More stages</summary>':'')+
          '<div class="la-edit"><input name="label" aria-label="Stage '+(i+1)+'" placeholder="Stage '+(i+1)+'" maxlength="56" value="'+html(s?.label)+'"><select name="workflow" aria-label="Workflow '+(i+1)+'">'+options(choices,s?.goal||'')+'</select></div>'
      })+'</details>','Save journey'))
  }
  function periodPanel(){
    const r=account,checkpoint=read(localKey()+'.read',0)
    show('Change window',title(new Date(r.end).toLocaleString())+para('This window filters product changes. Work and decisions always show the latest known state.')+
      flex(btn('Last 7 days','span','7','border')+btn('Last 28 days','span','28','border')+(checkpoint?btn('Since my review','span','0','border'):''))+
      sub(r.source.scope||'Checked against the local branch and tracked tasks. Git history alone cannot establish release.')+
      (r.partial?issue('Some history is unavailable.'): '')+
      (r.demo||!r.source.asOf&&!r.live?'':flex(btn('Mark reviewed through '+r.date(r.end),'checkpoint','','primary'))+sub('Saves this point in this browser. Nothing is approved.'))+
      (checkpoint?sub('Last marked '+new Date(checkpoint).toLocaleString()):'')+btn('Inspect history','history'))
  }
  function historyPanel(){
    const r=account
    const record=x=>box(title(r.date(x.time)+' · '+short(x.head)+(x.support?' · Supporting activity':''))+para(x.subject)+
      (x.deployment?fileLinkPlain('Production · '+x.deployment):'')+many(x.files,f=>fileLink(f)))
    show('Changes · '+r.range,sub(r.source.scope||'Source history on the checked out branch. Check a release independently.')+
      flex(btn('Change window','period')+btn('Review workflows','mapping')+btn('Activity','activity'))+
      many(r.changes,x=>box(title(x.state+' · '+r.date(x.time))+para(x.text)+chips(x.goals)))+
      (r.partial?issue('History is partial. Some changes may be missing.'):'')+
      (r.unclassified.length?sub('Some revisions have no confirmed product impact. Inspect their diffs before updating this account.'):'')+
      title('Revisions')+(r.records.length?many(r.records,record):sub('No revisions in the available window.'))+
      (r.older.length?'<details><summary>Earlier evidence</summary>'+many(r.older,x=>para(x.text)+many(x.records,record))+'</details>':''))
  }
  function story(i){
    const r=account,j=r.first
    const list=[r.changes,[...r.tasks,...r.plans],[...r.attention,...r.checks]][i]
    const xs=r.selected?r.highlights(j,list):list
    const copy=r.rows[i]
    show(['What changed','Work in progress','Your attention'][i],title(i?'As of '+r.date(r.end):r.range)+
      (!xs.length?para(copy.text)+(copy.detail?sub(copy.detail):''):'')+
      many(xs,x=>{
        const route=r.routes.find(v=>r.highlights(v,[x]).length)
        return box(title(x.state+(x.time?' · '+r.date(x.time):''))+'<h2>'+html(x.text)+'</h2>'+(x.detail?para(x.detail):'')+
          (route?sub(route.name):'')+
          (x.outdated?issue('Source has changed since this reading. Check the current product.'): '')+
          (x.task?btn(i===2?'Review task →':'Open task →','task',x.task,'primary'):x.program?btn('Open program','program',x.program,'primary'):
            btn('Start program','start',route?.id,'primary'))+chips(x.goals)+
          (x.file?fileLink(x.file)+sub('A proposed question based on linked evidence. Check it in the actual product.'): '')+
          many(x.records||[],v=>fileLinkPlain((v.deployment?'Production · '+v.deployment+' · ':'')+v.head)+many(v.files,f=>fileLink(f))))
      })+
      (i===0?btn('Inspect history →','history','','border')+btn('Review new changes','mapping'):i===1?many(r.source.drafts||[],d=>box(title('Draft · '+r.date(d.updated))+para(d.title)+chips([d.goal])))+btn('All activity','activity'):btn('Check map evidence','inventory'))+
      (p.journeys.length||p.timeline?btn('Paths & history →','detail'):''))
  }
  function landscapeAction(action,k){
    if(action==='journey'||action==='unfocus'){focus=k;home()}
    if(action==='choose'||action==='chooseJourney'){
      const start=action==='choose'
      show(start?'What should improve?':'All journeys',many(account.routes,r=>btn(r.name,start?'start':'journey',r.id,'ov-entry'))+(start?btn('Choose workflows across journeys','new','','border'):''))
    }
    if(action==='start')newProgram(routeBy(k)?.goals||[])
    if(action==='story')story(Number(k))
    if(action==='history')historyPanel()
    if(action==='period')periodPanel()
    if(action==='span'){span=Number(k);home()}
    if(action==='checkpoint'){saveLocal(localKey()+'.read',account.end);span=0;home()}
    if(action==='route')routeForm(routeBy(k))
  }
