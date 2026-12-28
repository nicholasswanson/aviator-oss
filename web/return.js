// Build a product account at two different times. Changes have a window.
// Active work and review requests always describe the latest evidence.
export function returnModel(p,w,areas,{now=Date.now(),days=7,after=0,daysBack=0,focus='',productArea=null}={}){
  const source=p.period||{}, map=p.reading||{}, live=!!p.plan, demo=source.source==='example'
  const end=source.asOf?Date.parse(source.asOf):now, today=new Date(end)
  // Snapshots keep the publisher's calendar, even when opened in a different time zone.
  const offset=(source.utcOffset||0)*60000
  const midnight=source.asOf?Math.floor((end+offset)/86400000)*86400000-offset-(days-1)*86400000:
    new Date(today.getFullYear(),today.getMonth(),today.getDate()-days+1).getTime()
  const start=after&&after<=end?after:midnight
  // Scrubbing moves the end of the change window only. Use local midnights
  // for a live checkout and the recorded calendar for a published snapshot.
  const back=after?0:Math.max(0,Math.min(days-1,Math.trunc(daysBack)))
  const through=!back?end:source.asOf?midnight+(days-back)*86400000-1:
    new Date(today.getFullYear(),today.getMonth(),today.getDate()-back+1).getTime()-1
  const inside=time=>Date.parse(time)<=through&&(after&&after<=end?Date.parse(time)>start:Date.parse(time)>=start)
  const date=x=>new Date(+new Date(x)+offset).toLocaleDateString('en-US',{month:'short',day:'numeric',...(source.asOf?{timeZone:'UTC'}:{})})
  const range=date(start)+' – '+date(through)
  const partial=!p.period||source.partial||Date.parse(source.since)>start
  const records=(source.records||[]).filter(r=>inside(r.time))
  const byTime=(a,b)=>Date.parse(b.time)-Date.parse(a.time)
  const routes=(map.journeys||[]).map(x=>w.routes?.find(j=>j.id===x.id)||x)
    .concat((w.routes||[]).filter(j=>!map.journeys?.some(x=>x.id===j.id)))
    .map(j=>({...j,owned:!!w.routes?.some(x=>x.id===j.id),goals:[...new Set(j.stages.map(s=>s.goal))]}))
  const stale=key=>!areas.some(d=>d.id===key&&!d.stale)
  const linked=(r,goals)=>goals.some(k=>r.goals.includes(k))
  const changes=[],ongoing=[],attention=[],plans=[],older=[]
  const used=new Set()
  for(const entry of map.impact||[]){
    const refs=(source.records||[]).filter(r=>entry.refs.includes(r.head)).sort(byTime)
    if(refs.length!==entry.refs.length)continue
    // A bundle becomes possible at the last contributing revision.
    const r=refs[0]
    const item={...entry,time:r.time,records:refs,goals:[entry.goal,...(p.also||[])],text:entry.summary,
      state:demo?'Example release':r.deployment?'Released':'In code · release unverified',
      kind:'impact',outdated:stale(entry.goal)}
    if(inside(r.time)){
      changes.push(item)
      for(const ref of refs)used.add(ref.head)
    }else if(Date.parse(r.time)<start)older.push(item)
  }
  for(const a of w.programs){
    for(const t of a.tasks){
      const item={task:t.id,program:a.id,goals:a.scope,text:a.objective}
      if(t.status==='accepted'&&inside(t.reviewedAt))
        changes.push({...item,state:'Accepted · release unverified',time:t.reviewedAt,kind:'accepted',detail:t.decision})
      if(a.closed)continue
      if(t.outdated||t.unavailable||t.run&&t.run.base!==p.head&&['running','review'].includes(t.status)){
        attention.push({...item,state:'Recheck branch',text:a.name,detail:t.unavailable?'The checkout is unavailable. Verify the result directly.':'The branch or its base changed. Recheck the evidence before accepting.'})
      }else if(t.status==='review'){
        attention.push({...item,state:'Awaiting review',text:t.question||'Review “'+a.name+'”',detail:t.question?a.objective:a.criteria})
      }else if(t.status==='running'){
        if(t.run?.automatic||t.run?.files?.length)ongoing.push({...item,state:t.run.automatic?'Agent run':'Working branch'})
        else plans.push({...item,state:'Branch prepared'})
      }else if(t.status==='failed'||t.status==='revise'){
        attention.push({...item,state:t.status==='failed'?'Run failed':'Changes requested',text:a.name,detail:t.decision||t.run?.message||a.objective})
      }else if(t.status==='queued')plans.push({...item,state:'Queued'})
    }
    if(!a.closed&&!a.tasks.length)plans.push({program:a.id,goals:a.scope,text:a.objective,state:'Planned'})
  }
  changes.sort(byTime)
  older.sort(byTime)
  const drafts=(source.drafts||[]).slice().sort((a,b)=>Date.parse(b.updated)-Date.parse(a.updated))
  for(const x of source.simulated||[])ongoing.push({state:'Example work',text:x.summary,goals:[x.goal]})
  for(const test of p.experiments||[])ongoing.push({experiment:test.id,state:'Sandbox test',text:test.result,goals:test.scope})
  const dedupe=xs=>xs.filter((x,i)=>!x.program||xs.findIndex(y=>x.program===y.program)===i)
  const tasks=dedupe(ongoing),checks=[]
  for(const d of map.decisions||[]){
    const area=areas.find(x=>x.id===d.goal)
    if(stale(d.goal)||!area.files.includes(d.file)||!routes.some(j=>j.id===d.journey&&j.goals.includes(d.goal)))continue
    checks.push({...d,journey:d.shared?undefined:d.journey,state:'Suggested check',goals:[d.goal],text:d.question,detail:d.reason})
  }
  const highlights=(r,items)=>items.filter(x=>x.journey?x.journey===r.id&&linked(r,x.goals):linked(r,x.goals))
  const weight=r=>(highlights(r,attention).some(x=>x.task)?16:0)+(highlights(r,changes).length?8:0)+
    (highlights(r,tasks).length?4:0)+(highlights(r,checks).length?2:0)+(highlights(r,plans).length?1:0)
  const first=routes.find(r=>r.id===focus)||routes.slice().sort((a,b)=>weight(b)-weight(a))[0]
  const selected=!!focus&&first?.id===focus
  const scoped=productArea&&!selected
  const list=xs=>selected?highlights(first,xs):scoped?xs.filter(x=>linked(x,productArea.goals)):xs
  const scope=selected?first.goals:scoped?productArea.goals:null
  const relevant=scope?areas.filter(a=>scope.includes(a.id)):areas
  const files=new Set(relevant.flatMap(a=>a.files))
  const unclassified=records.filter(r=>!r.support&&!used.has(r.head)&&(!scope||r.files?.some(f=>files.has(f))))
  const update=list(changes)[0],previous=list(older)[0]
  const active=list(tasks)[0],pending=list(plans)[0],decision=list(attention)[0]||list(checks)[0]
  const draft=drafts.find(d=>selected?first.goals.includes(d.goal):scoped?productArea.goals.includes(d.goal):true)
  const blank=selected?'No confirmed change to this journey.':scoped?'No confirmed change in this area.':partial?'No confirmed product change in the available history.':source.source==='snapshot'&&source.releases?'No new product release in this period.':'No user-facing change identified in this period.'
  const changed=update?{...update,label:update.state+' · '+date(update.time),detail:update.outdated?'Source has changed since this revision.':update.detail}:{
    label:'What changed',text:unclassified.length?'Recent edits still need a product review.':blank,
    detail:previous&&!after?'Last '+(previous.records[0].deployment?'release':'in code')+' · '+date(previous.time)+' — '+previous.text:
      unclassified.length?'Their effect on users is unknown.':!p.period?'This export has no dated history.':''}
  const oldDraft=draft&&Date.parse(draft.updated)<end-7*86400000
  const progress=active?{...active,label:active.experiment?'Tested in sandbox':'In progress · '+active.state}:pending?{...pending,label:pending.state+' · work unconfirmed'}:
    draft?{label:'Work now · snapshot',text:oldDraft?'No recent work confirmed. Agent activity is unavailable.':'Open draft · '+draft.title+'. Work is unconfirmed.',detail:oldDraft?'Last open draft · '+draft.title+', '+date(draft.updated)+'.':'Agent activity unavailable.'}:
    {label:'In progress',text:scoped?'No active work confirmed in this area.':live?'No active work tracked in Aviator.':selected?'No work confirmed for this journey.':source.pulls?'No open pull requests as of '+date(end)+'.':'No active work confirmed.',detail:live?'':demo?'Illustrative data.':p.period?'Agent activity unavailable.':'No live work feed is connected.'}
  if(p.edition!=null&&!active&&!pending){
    progress.label='Simulated workspaces'
    const events=p.customers.flatMap(c=>c.events.map(e=>({...e,customer:c.name}))).filter(e=>!scope||scope.includes(e.goal)).sort((a,b)=>b.date.localeCompare(a.date))
    const event=events[0]
    progress.text=event?event.customer+' · '+event.label+'.':'No simulated activity in this area yet.'
    progress.goals=event?[event.goal]:[]
    progress.detail=event?date(event.date)+' · Simulation only':''
  }
  const needs=decision?{...decision,label:decision.task?(decision.state==='Awaiting review'?'Your decision · awaiting review':decision.state):'Worth checking'}:
    {label:'Your attention',text:relevant.some(d=>d.stale)?'Recheck the workflows whose sources changed.':unclassified.length?'Check which recent edits affect people.':!routes.length?'Map the journey from the first need to a successful outcome.':'No outstanding review found.',detail:relevant.some(d=>d.stale)?'Earlier evidence may no longer describe the product.':''}
  const collections=[list(changes),list([...tasks,...plans]),list([...attention,...checks])]
  // A count beside a review should count only other review requests.
  const extra=[collections[0],list(tasks).length?list(tasks):list(plans),list(attention).length?list(attention):list(checks)]
    .map(xs=>Math.max(0,xs.length-1))
  return {source,live,demo,start,end,through,range,date,partial,records,routes,first,selected,changes,older,tasks,plans,attention,checks,collections,
    rows:[changed,progress,needs],unclassified,highlights,extra}
}
