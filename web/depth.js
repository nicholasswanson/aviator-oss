// One evidence index drives the timeline, journey summaries and map. Future
// checkpoint IDs can position a tick but cannot supply nodes or explanations.
export function changeIndex(book, report, workflows) {
  if (book) return book.frames.map((f, index) => ({
    index, head:f.head, time:f.time, title:f.headline, summary:f.summary,
    goals:[f.goal, ...f.also].filter(Boolean), files:Object.keys(f.evidence).map(path=>book.root+path),
    pull:f.pull, state:'In code'
  }))
  const events=report.changes.map(x=>({
    ...x, head:x.records?.[0]?.head, title:x.text, summary:x.detail||x.state,
    files:[...new Set((x.records||[]).flatMap(r=>r.files||[]))]
  }))
  // File matches are useful leads without being confirmed product changes.
  for (const record of report.unclassified) {
    const files=record.files||[]
    const goals=workflows.filter(d=>d.files.some(f=>files.includes(f))).map(d=>d.id)
    if (goals.length) events.push({...record, files, goals, title:record.subject,
      summary:'File changed. The effect on the experience is unconfirmed.', state:'File edit'})
  }
  return events.sort((a,b)=>Date.parse(a.time)-Date.parse(b.time)).map((e,index)=>({...e,index}))
}

export function eventMatches(n,e){
  if(n.file)return e.files.includes(n.file)
  if(n.change)return n.change.index===e.index
  if(n.page)return e.files.some(f=>n.page.files.includes(f))
  return e.goals.some(k=>n.goals.includes(k))
}

export function journeySignals(j, account, events){
  const inScope=x=>x.goals.some(k=>j.goals.includes(k))
  const work=account.tasks.filter(inScope)
  const attention=account.highlights(j,account.attention)
  const checks=account.highlights(j,account.checks)
  const recent=events.filter(inScope).slice().reverse()
  const status=attention[0]?.state||(checks.length?'Open question':work.length?'In progress':'No open flags')
  return {status,work,attention,checks,recent,plans:account.plans.filter(inScope)}
}

// A stable area owns each workflow. Both screen and change branches end
// in file identities, with old evidence bound to its own immutable revision.
export function depthMap(groups,workflows,events,report,{hub,head,through,start}){
  const score=a=>new Set(a.journeys.flatMap(j=>j.goals).filter(g=>!a.goals.includes(g))).size
  const center=groups.find(a=>a.id===hub)||groups.slice().sort((a,b)=>score(b)-score(a))[0]
  const nodes=[],byKey=new Map()
  function add(parent,kind,key,label,fields={}){
    const n={parent,kind,key,label,children:[],level:parent?parent.level+1:0,
      area:parent?.area, goals:parent?.goals, ...fields}
    nodes.push(n)
    byKey.set(n.key,n)
    parent?.children.push(n)
    n.events=events.filter(e=>eventMatches(n,e))
    n.past=n.events.filter(e=>Date.parse(e.time)<=through)
    n.recent=n.past.filter(e=>Date.parse(e.time)>=start)
    const relevant=x=>x.goals.some(k=>n.goals.includes(k))
    n.work=report.tasks.filter(x=>relevant(x)&&!n.change&&(!n.file||x.files?.includes(n.file))&&(!n.page||x.files?.some(f=>n.page.files.includes(f))))
    n.review=n.level<2?[...report.attention,...report.checks].filter(relevant):[]
    n.state=n.work.length?'active':n.recent.length?'changed':'quiet'
    return n
  }
  function source(parent,file,revision,change){
    const label=file.split('/').at(-1)
    return add(parent,'file',parent.key+':file:'+file,label,{file,revision,change})
  }
  for(const a of groups){
    const node=add(null,'area','a:'+a.id,a.name,{area:a,goals:a.goals,hub:a===center})
    for(const child of a.children){
      const d=workflows.find(x=>x.id===child.goal)
      const flow=add(node,'workflow','w:'+d.id,child.label,{workflow:d,goals:[d.id]})
      const covered=new Set()
      for(const e of flow.past.slice().reverse()){
        const change=add(flow,'change',flow.key+':event:'+(e.head||e.task||e.index),e.title,{change:e})
        for(const file of e.files){
          covered.add(file)
          source(change,file,e.head,e)
        }
      }
      for(const page of d.pages){
        const same=d.pages.some(x=>x!==page&&x.name===page.name)
        const label=same&&page.url?page.url.split('/').filter(Boolean).slice(-2).join(' / '):page.name
        const screen=add(flow,'screen',flow.key+':page:'+page.id,label,{page})
        for(const file of [...new Set([page.file,...page.files].filter(Boolean))]){
          covered.add(file)
          source(screen,file,head)
        }
      }
      for(const file of d.files)if(!covered.has(file))source(flow,file,head)
    }
  }
  return {nodes,byKey,hub:byKey.get('a:'+center?.id)}
}

// The camera changes size continuously. Parent and child positions never
// switch coordinate systems when an additional level becomes legible.
export function placeDepth(model,W,H){
  const narrow=W<750, compact=W<500
  const others=model.nodes.filter(n=>n.level===0&&!n.hub)
  const rows=Math.ceil(others.length/2)
  const dx=Math.min(W*(compact?.326:narrow?.31:.263),460)
  const dy=Math.min((H-(narrow?86:128))/Math.max(2,rows-1),305)
  const r=Math.min(dx*(compact?.306:.328),dy*.333,120)
  const z1=Math.max(2.45,Math.min(W*(compact?.308:.226),H*.258,305)/r)
  const factor=6.4
  const levels=[1,z1,z1*factor,z1*factor*factor,z1*factor*factor*2.45]
  if(model.hub)Object.assign(model.hub,{x:0,y:0,side:0})
  others.forEach((a,i)=>{
    const side=i%2?1:-1
    const count=side===1?Math.floor(others.length/2):rows
    const row=Math.floor(i/2)-(count-1)/2
    const x=side*dx*(row===0&&count>1?1.08:1)
    Object.assign(a,{x,y:others.length===2?side*dy*.68:row*dy,side})
    if(others.length===1){a.x=dx*.7;model.hub.x=-dx*.7}
  })
  for(const parent of model.nodes){
    const count=parent.children.length
    if(!count)continue
    parent.children.forEach((n,i)=>{
      const side=parent.side||1
      const index=count===1?0:i/(count-1)-.5
      const arc=count===2?.50:count===3?.71:count===4?.92:1.14
      const outward=parent.level===0&&!parent.hub&&count<=5
      // Keep a screen's supporting files above its interface.
      const angle=parent.page&&count>2?Math.PI*(1+i/(count-1)):outward?Math.PI*arc*index:
        count===1?(side===1?0:Math.PI):
        (count===2?0:-Math.PI/2)+2*Math.PI*i/count
      const length=r/Math.pow(factor,parent.level)*(count>9?1.13:1)
      const vx=Math.cos(angle)*(outward?side:1)
      const vy=parent.page?(count>2?-.38*Math.abs(Math.sin(angle)):0):Math.sin(angle)
      n.x=parent.x+length*vx
      n.y=parent.y+length*vy
      n.side=Math.abs(vx)<.24?0:Math.sign(vx)
      n.placement=outward?(side===1?'right':'left'):vy<-.54?'top':vy>.54?'bottom':vx<0?'left':'right'
    })
  }
  return {levels,base:Math.min(1,(H-55)/(Math.max(0,rows-1)*dy+2*r)),radius:r}
}

// At each scale, prefer visible children over their encompassing parent.
// Panning a child offscreen removes its evidence from the strip immediately.
export function visibleEvents(nodes,level,W,H,route){
  const onMap=n=>(n.sx>=0&&n.sy>=0&&n.sx<=W&&n.sy<=H||n.board&&n.board.top<H)
    &&(!route||n.goals.some(k=>route.goals.includes(k)))
  const visible=nodes.filter(n=>onMap(n)&&n.level===level)
  const sources=visible.slice()
  for(const n of nodes){
    if(!onMap(n))continue
    if(n.level<level&&(!n.children.length||!n.children.some(onMap)))sources.push(n)
    if(n.level===level+1&&n.parent&&!onMap(n.parent)&&n.labelAlpha>.3)sources.push(n)
  }
  const ids=new Set(sources.flatMap(n=>n.events.filter(e=>!route||e.goals.some(k=>route.goals.includes(k))).map(e=>e.index)))
  // A tracked workflow still owns its history when the scrubber precedes
  // a revision. Keep its date discoverable without materializing future evidence.
  for(const n of nodes)if(onMap(n)&&n.kind==='workflow'&&level===2){
    for(const e of n.events)if(!n.past.includes(e))ids.add(e.index)
  }
  return {ids,sources}
}
