import {digest, indexSources} from './source.mjs'
import {parseSources,parserVersion,ref,getPages,pageName,traceControl,gatesFor,guardKey,inside,confirmation,tabControl,closeFor,localAnchor,controlText,testFor,words} from './trace.mjs'

const key=(...parts)=>digest(JSON.stringify(parts))
const dedup=refs=>[...new Map(refs.filter(Boolean).map(r=>[r.file+'#'+r.line,r])).values()]
const isClear=value=>value===null||value===false||value===''
const firstEffect=(action,gate)=>action.effects.find(e=>e.kind==='state'&&e.key===gate.name&&e.m===gate.m&&e.owner===gate.owner)
const background=c=>c.effects.find(e=>e.kind==='background')
const hint=c=>background(c)?.name?words(background(c).name).toLowerCase():'background work'
const affects=(e,g)=>e.kind==='state'&&e.m===g.m&&e.owner===g.owner
const changedInput=(c,g)=>c.effects.find(e=>affects(e,g)&&g.inputs.has(e.key))
const resetFor=(c,g)=>c.effects.find(e=>affects(e,g)&&e.key===g.name&&isClear(e.value))

// A scoped line match is useful when reviewing old patches. Require that the
// exact line occurs only once in this file. Keep the source text local.
function anchorIndex(files){
  const indexed=new Map()
  return r=>{
    if(!indexed.has(r.file)){
      const lines=files.get(r.file).split('\n').map(l=>l.trim()),seen=new Set(),repeated=new Set()
      for(const l of lines){
        if(seen.has(l))repeated.add(l)
        seen.add(l)
      }
      indexed.set(r.file,{lines,repeated})
    }
    const {lines,repeated}=indexed.get(r.file),line=lines[r.line-1]
    if(line?.length>=10&&!repeated.has(line))r.lineKey=digest(line)
  }
}

function openLabel(g,c,dest){
  if(c.explicit)return controlText(c)
  // Dynamic row labels often give us only the callback name. Prefer the
  // object being inspected so a private function rename can't rename a path.
  const subject=g.cond.getText().match(/^(?:selected|active|current)([A-Z]\w*)$/)?.[1]
  return 'Open '+(subject?words(subject):dest).toLowerCase()
}

// A page that only renders a single imported component can move to a
// different URL without changing the identity of the experience. If two
// pages wrap the same component, keep their different routes as identities.
function entryKeys(pages){
  const wrappers=new Map()
  for(const {route,group} of pages){
    const [page,child]=group
    if(!child||page.mod===child.mod)continue
    const elements=page.mod.elements.filter(e=>e.owner===page.owner)
    if(elements.length!==1||page.mod.imports.get(elements[0].name)?.file!==child.mod.file)continue
    const key='component:'+child.mod.file+'#'+child.owner
    wrappers.set(key,wrappers.has(key)?null:route)
  }
  return new Map([...wrappers].filter(([,route])=>route).map(([key,route])=>[route,key]))
}

// The only input to inference is the source tree. Profile, run notes and history
// are joined later, so a review cannot leak into a candidate or its name.
export function discover(files,index=indexSources(files)){
  const db=parseSources(files)
  if(!db)return null
  const states={},steps={},paths=new Map()
  const indexAnchor=anchorIndex(files)
  const pages=index.routes.map(route=>{
    const group=getPages(db,route)
    const name=pageName(db,route,group)
    return {route,group,name}
  })
  const ids=entryKeys(pages)
  const identity=route=>ids.get(route)||route.url
  const state=(route,kind,name)=>{
    const id='s-'+key(identity(route),kind)
    states[id]=name
    return id
  }
  let traced=0
  for(const {route,group,name} of pages){
    if(!group.length||paths.size>=120)continue
    const root=state(route,'entry',name)
    function action(c,from,to,kind,reading,{refs=[],question,label=controlText(c),slot='',legacyTo=to,outcome}={}){
      // The control is the identity. Its current effect is an observation.
      const id='a-'+key(from,kind,c.event||'',c.selector||'',slot)
      const legacyId='a-'+key(from,legacyTo,kind,c.call||c.event||label,c.branches?.[0]||(!c.call?label:''))
      const support=[...c.refs,...refs,testFor(db,c,route)].filter(Boolean)
      const anchors=dedup(support)
      anchors.forEach(indexAnchor)
      if(!steps[id])steps[id]={
        from,to,name:label,kind,reading,refs:anchors,legacyId,
        support:key(support.map(r=>r.span)),
        ...(kind==='download'?{legacyTo}:{}),
        ...(outcome?{outcome}:{}),
        question:question||'Does this result match what a person sees in the running app?',
        scenario:'Open '+route.url+'. From '+states[from]+', use “'+label+'”. '+
          (to?'Check for '+states[to]+'.':'Check whether the detail remains open for different inputs.')
      }
      return id
    }
    function propose(path,reason,weight,focus=path[0]){
      const id='j-'+key(identity(route),path)
      if(paths.has(id)||paths.size>=120)return
      const title=path.map(k=>steps[k].name).join(' → ')
      const checked=path.filter(k=>steps[k].refs.some(r=>r.role==='Test interaction')).length
      const legacyId='j-'+key(identity(route),path.map(k=>steps[k].legacyId))
      paths.set(id,{id,legacyId,name:title,route:route.url,path,focus,reason,checked,score:weight+checked})
    }
    const events=[],gates=[]
    for(const {mod,owner} of group){
      const local=mod.controls.filter(c=>c.owner===owner)
      for(const c of local.slice(0,100)){
        const event=traceControl(db,c,group)
        if(event.effects.length){events.push(event);traced++}
      }
      gates.push(...gatesFor(db,mod,owner))
    }
    const tabs=new Map()
    for(const g of gates.filter(g=>g.value)){
      const tab=tabControl(db,g)
      if(!tab)continue
      const title=tab.label.replace(/^Show /,'')
      const branch=state(route,'tab:'+g.name+':'+g.value,title)
      const select=action(tab,root,branch,'view','The view selector changes “'+g.name+'”. The value “'+g.value+'” selects the '+title+' branch.',{slot:[g.name,g.value]})
      tabs.set(g,{branch,select})
      for(const c of events.filter(e=>inside(g,e))){
        const download=c.effects.find(e=>e.kind==='download')
        if(!download)continue
        const slot=c.selector||c.explicit||'download'
        const file=state(route,'download:'+slot,c.label.replace(/^export /i,'')+' file')
        const legacyTo='s-'+key(identity(route),'download:'+c.call)
        const run=action(c,branch,file,'download','The '+title+' branch has a download control. Its handler sets a download filename.',{
          refs:[ref(download.n,'Download')],question:'Does the downloaded file contain the same records as this view?',slot,legacyTo})
        propose([select,run],'A view selector exposes a control that creates a download.',10,run)
      }
    }

    for(const g of gates.filter(g=>!g.value)){
      const related=events.filter(e=>firstEffect(e,g))
      const opens=related.filter(c=>['onClick','onOpen','onSubmit'].includes(c.event)&&!isClear(firstEffect(c,g).value)&&!inside(g,c))
      const closes=events.filter(c=>c.event==='onChange'&&c.explicit?
        resetFor(c,g)||changedInput(c,g):
        isClear(firstEffect(c,g)?.value)&&(inside(g,c)||c.event==='onBack'||c.event==='onClose'))
      if(!opens.length||!closes.length)continue
      // Suppress a generic header toggle repeated on every page. Require a
      // distinct rendered component or an explicit confirmation in the branch.
      for(const open of opens){
        const confirm=confirmation(g,open)
        const controlled=closes.some(c=>inside(g,c)&&c.explicit)
        if(!confirm&&!g.component&&!/^[A-Z]/.test(g.componentName)&&!controlled)continue
        if(!confirm&&!g.component&&/^(header|nav|aside)$/i.test(g.componentName))continue
        const tab=tabs.get(gates.find(t=>tabs.has(t)&&inside(t,open)))
        const from=tab?.branch||root
        const dest=confirm||g.description
        if(!dest||dest===controlText(open)||dest===states[from]||/^(close|dismiss|cancel)\b/i.test(dest))continue
        const entry=openLabel(g,open,dest)
        const detail=state(route,'reveal:'+g.name+':'+(confirm?open.branches[0]||entry:'panel'),dest)
        const effect=firstEffect(open,g)
        const extra=background(open)
        const refs=[ref(effect.n,'State change'),ref(g.cond,'Visible branch')]
        let reading='“'+entry+'” sets “'+g.name+'”. The interface uses that state to show '+dest+'.'
        if(extra){
          refs.push(ref(extra.n,'Deferred work'))
          reading+=' A conditional call can schedule work to '+hint(open)+'.'
        }
        const slot=[g.name,confirm?open.branches[0]||entry:opens.length>1&&!open.selector?open.explicit:'']
        const start=action(open,from,detail,'reveal',reading,{refs,label:entry,slot})
        const distinct=new Set()
        for(const close of closes){
          if(close===open||close.label==='Change'||distinct.has(controlText(close)))continue
          const insideBranch=inside(g,close)
          if(tab&&close.event==='onChange')continue
          const isEdit=close.event==='onChange'
          if(!isEdit&&!insideBranch&&close.event!=='onBack'&&close.event!=='onClose')continue
          const label=controlText(close)
          distinct.add(label)
          const clear=resetFor(close,g),input=changedInput(close,g)
          const reset=!clear?'unknown':clear.guards.length?'conditional':'clear'
          const outcome={reset}
          const refs=[ref(g.cond,'Visible branch')]
          if(clear)refs.unshift(ref(clear.n,reset==='clear'?'State cleared':'Possible reset'))
          if(input)refs.push(ref(input.n,'Lookup input'))
          if(reset==='conditional'){
            outcome.guard=guardKey(clear.guards)
            refs.push(...clear.guards.map(({cond})=>ref(cond,'Reset condition')))
          }
          const reading=reset==='unknown'?
            '“'+label+'” changes an input to the lookup for '+dest+'. No explicit reset of “'+g.name+'” was traced. The result depends on whether the selection still matches.':
            reset==='conditional'?
            '“'+label+'” clears “'+g.name+'” only under a runtime condition. Check whether '+dest+' stays visible on each branch.':
            '“'+label+'” clears “'+g.name+'”, which controls '+dest+'. '+(extra?'The linked handler does not establish whether deferred work is canceled.':'The return to '+name+' is inferred from that condition.')
          const result=action(close,detail,reset==='clear'?root:null,isEdit?'edit':'return',reading,{
            refs,question:extra?'Should '+label+' also cancel pending work to '+hint(open)+'?':isEdit?'Should changing '+label.toLowerCase()+' take the user out of the current view?':'Where should the user return after this action?',
            label:isEdit?'Change '+label.toLowerCase():label,
            slot:close.selector||input?.key||(isEdit||closes.filter(c=>c.event===close.event).length>1?label:''),outcome,legacyTo:root})
          propose([...(tab?[tab.select]:[]),start,result],
            reset==='unknown'?'This input feeds the selected item lookup. Its effect on the detail view needs a runtime check.':
            reset==='conditional'?'A runtime condition controls the reset. Exercise both outcomes.':
            extra?'A control exposes a reversal while a separate branch can schedule work.':
            isEdit?'This control clears the same state that opened the detail view.':
            'The opening and returning actions write the same state used by the visible branch.',
            extra?16:isEdit?7:confirm?12:tab?11:13,extra||isEdit?result:start)
        }
      }
    }

    // History-backed context providers may host their panel above the page.
    for(const e of events){
      const set=e.effects.find(x=>x.kind==='query'&&x.action==='set'&&x.key)
      const pushed=e.effects.find(x=>x.kind==='history'&&x.call==='pushState')
      if(!set||!pushed||set.m!==pushed.m)continue
      const close=closeFor(db,set.m,group)
      const del=close?.effects.find(x=>x.kind==='query'&&x.action==='delete'&&x.key===set.key)
      if(!del)continue
      const detail=state({url:'shared:'+set.m.defaultName},'param:'+set.key,close.panel)
      const name='Open '+words(set.key).toLowerCase()
      const open=action(e,root,detail,'history-open','The handler sets the “'+set.key+'” URL parameter and can add a browser history entry.',
        {refs:[ref(set.n,'URL parameter'),ref(pushed.n,'History entry')],label:name,slot:set.key})
      const back=close.effects.find(x=>x.kind==='history'&&x.call==='back')
      const end=action(close,detail,root,'history-close','The panel can close by '+(back?'going back or ':'')+'removing “'+set.key+'” from the URL.',
        {refs:[ref(del.n,'Parameter removed'),back&&ref(back.n,'Browser Back')],question:'What happens after opening a direct link instead of going through the list?',slot:identity(route)})
      propose([open,end],'The open and close handlers write and remove the same URL parameter.',9,end)
      const replace=e.effects.find(x=>x.kind==='history'&&x.call==='replaceState')
      if(replace){
        const change=action(e,detail,detail,'history-replace','An alternate branch replaces the current history entry while changing the same URL parameter.',{
          refs:[ref(replace.n,'History replacement'),ref(set.n,'URL parameter')],question:'When switching items, what should the browser Back button restore?',label:'Switch '+words(set.key).toLowerCase()})
        propose([open,change,end],'The same handler can push a new entry or replace the current one. Check which branch runs while the panel stays open.',8,change)
      }
      break
    }
    // Only stitch literal destinations with another concrete action, never
    // guess transitions between siblings simply because they share a file.
    for(const exit of localAnchor(group[0].mod,group[0].owner)){
      const dest=pages.find(p=>p.route.url===exit.target)
      if(!dest||!dest.group.length||dest.route===route)continue
      const back=localAnchor(dest.group[0].mod,dest.group[0].owner).find(a=>a.target===route.url)
      if(!back)continue
      const to=state(dest.route,'entry',dest.name)
      const edge=(a,f,t)=>action({...a,label:a.name,el:a.node,refs:[ref(a.node,'Navigation')]},f,t,'navigation','The link names the route '+a.target+'.',{slot:a.name})
      propose([edge(exit,root,to),edge(back,to,root)],'Both pages link directly to one another.',5)
    }
  }
  const journeys=[...paths.values()].sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id))
  const counts=new Map()
  for(const j of journeys)counts.set(j.name,(counts.get(j.name)||0)+1)
  for(const j of journeys)if(counts.get(j.name)>1)j.name=states[steps[j.path[0]].from]+' · '+j.name
  const used=new Set(journeys.flatMap(j=>j.path))
  const nodes=new Set()
  for(const [id,t] of Object.entries(steps)){
    if(!used.has(id)){delete steps[id];continue}
    nodes.add(t.from);if(t.to)nodes.add(t.to)
  }
  for(const id of Object.keys(states))if(!nodes.has(id))delete states[id]
  const report={version:3,parser:'TypeScript '+parserVersion,files:db.modules.size,skipped:db.skipped,
    routes:index.routes.length,traced,paths:journeys.length,actions:used.size,
    linkedTests:Object.values(steps).filter(s=>s.refs.some(r=>r.role==='Test interaction')).length}
  return {states,steps,journeys,generated:true,report}
}

// Describe overlap after discovery. A source location can support several
// behaviors. Sharing a line is a pointer for review, never a correctness score.
export function compareEvidence(candidate,manual){
  const locations=new Map()
  const where=r=>r.file+'#'+r.line
  for(const t of Object.values(manual.steps))for(const r of t.refs){
    if(!r.line||r.matched!=='exact')continue
    if(!locations.has(where(r)))locations.set(where(r),new Set())
    locations.get(where(r)).add(t.id)
  }
  const byAction={},linked=new Set()
  for(const t of Object.values(candidate.steps)){
    const matches=new Map()
    for(const r of t.refs)for(const id of locations.get(where(r))||[]){
      if(!matches.has(id))matches.set(id,[])
      matches.get(id).push(where(r))
      linked.add(id)
    }
    byAction[t.id]=[...matches].map(([id,lines])=>({id,lines})).sort((a,b)=>b.lines.length-a.lines.length)
  }
  return {byAction,unmatched:Object.keys(manual.steps).filter(id=>!linked.has(id))}
}

// Keep the overview stable between journeys. Place the most connected state
// first, then its neighbors and finally the more distant nodes.
export function initialLayout(states,steps){
  const adjacency=new Map(Object.keys(states).map(k=>[k,new Set()]))
  if(adjacency.size<3||adjacency.size>9)return {}
  for(const t of Object.values(steps)){
    if(t.from===t.to||!t.to)continue
    adjacency.get(t.from).add(t.to)
    adjacency.get(t.to).add(t.from)
  }
  const rank=(a,b)=>adjacency.get(b).size-adjacency.get(a).size||a.localeCompare(b)
  const all=[...adjacency.keys()].sort(rank)
  const order=[all[0]],layout={}
  for(let i=0;i<order.length;i++)for(const next of [...adjacency.get(order[i])].sort(rank)){
    if(!order.includes(next))order.push(next)
  }
  for(const k of all)if(!order.includes(k))order.push(k)
  const slots={
    3:[[.5,.31],[.22,.69],[.78,.69]],
    4:[[.44,.28],[.76,.53],[.23,.69],[.14,.23]],
    5:[[.36,.46],[.66,.28],[.20,.17],[.27,.78],[.79,.68]]
  }
  if(slots[all.length])order.forEach((k,i)=>layout[k]=slots[all.length][i])
  return layout
}
