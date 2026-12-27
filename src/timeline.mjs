import {readdirSync,statSync} from 'node:fs'
import path from 'node:path'
import {digest} from './source.mjs'
import {json,validate} from './model.mjs'

// A frame contains only evidence needed for the discovered map. In particular,
// do not copy source bodies, diffs, profile notes, or live observations.
export function capture(project,at=new Date().toISOString()){
  const d=project.discovery||project
  const report=d.report
  if(!report)throw new Error('Timeline capture requires npm ci --ignore-scripts.')
  const {id,branch,head,dirty,imports}=project
  const steps=report.paths?d.steps:{}
  const files=new Set(Object.values(steps).flatMap(t=>t.refs.map(r=>r.file)))
  const local=Object.fromEntries([...files].map(k=>[k,(imports[k]||[]).filter(f=>files.has(f))]))
  return structuredClone({format:1,project:id,branch,revision:head,working:!!dirty.length,dirty:dirty.filter(f=>files.has(f)),
    committedAt:report.committedAt,parents:report.parents,capturedAt:at,report,imports:local,
    layout:report.paths?d.layout:{},states:report.paths?d.states:{},steps,journeys:report.paths?d.journeys:[]})
}

export function readFrames(input,project){
  if(!statSync(input).isDirectory()){
    const data=json(input)
    if(data.format!==1||!Array.isArray(data.frames))throw new Error('Expected a format 1 timeline with a frames array.')
    return data.frames.filter(f=>f.project===project)
  }
  const dir=path.join(input,digest(project))
  let entries
  try{entries=readdirSync(dir,{withFileTypes:true})}
  catch(e){if(e.code==='ENOENT')return [];throw e}
  return entries.filter(e=>e.isFile()&&/^[a-f0-9]{20}\.json$/.test(e.name)).map(e=>json(path.join(dir,e.name)))
}

const when=f=>f.working||!f.committedAt?f.capturedAt:f.committedAt
const describe=(f,j,legacy)=>JSON.stringify([j.name,j.path.map(k=>{
  const t=f.steps[k]
  return [t.name,t.kind,f.states[t.from],f.states[t.to],t.reading,t.question,legacy?null:t.outcome]
})])
const evidence=(f,j,legacy)=>JSON.stringify(j.path.map(k=>{
  const t=f.steps[k],span=!legacy&&t.support
  return [span,t.refs.map(r=>[r.file,r.line,r.role,span?null:r.fingerprint])]
}))

// Translate only exact, one-to-one legacy identities. Ambiguous mappings stay
// separate. Version 2 frames keep their original readings, timestamps and
// references. Neither the archive nor the caller's records are rewritten.
function bridge(records){
  const actions=new Map(),paths=new Map(),states=new Map()
  function remember(map,old,id){
    if(old)map.set(old,map.has(old)&&map.get(old)!==id?null:id)
  }
  for(const f of records){
    if(f.report?.version!==3)continue
    for(const [id,t] of Object.entries(f.steps)){
      remember(actions,t.legacyId,id)
      remember(states,t.legacyTo,t.to)
    }
    for(const j of f.journeys)remember(paths,j.legacyId,j.id)
  }
  const action=id=>actions.get(id)||id,path=id=>paths.get(id)||id,state=id=>states.get(id)||id
  return f=>{
    if(f.report?.version!==2)return f
    // Never collapse two controls or paths that coexisted in a snapshot.
    const unique=ids=>ids.length===new Set(ids).size
    if(!unique(Object.keys(f.steps).map(action))||!unique(f.journeys.map(j=>path(j.id)))||
       !unique(Object.keys(f.states).map(state)))return f
    const remap=obj=>Object.fromEntries(Object.entries(obj||{}).map(([k,v])=>[state(k),v]))
    return {...f,states:remap(f.states),layout:remap(f.layout),
      steps:Object.fromEntries(Object.entries(f.steps).map(([k,t])=>[action(k),{...t,id:action(k),
        from:state(t.from),to:state(t.to),journeys:t.journeys.map(path)}])),
      journeys:f.journeys.map(j=>({...j,id:path(j.id),path:j.path.map(action),focus:action(j.focus)}))}
  }
}

// A changed supporting file can warrant a closer look without implying that
// the user-facing path changed. A new URL is also independent of path identity.
export function difference(before,after){
  if(!before)return null
  const legacy=before.report?.version===2&&after.report?.version===3
  if(legacy)before=bridge([after])(before)
  const prev=new Map(before.journeys.map(j=>[j.id,j]))
  const now=new Map(after.journeys.map(j=>[j.id,j]))
  const added=[],removed=[],revised=[],sources=[],moves=new Map()
  for(const [id,j] of now){
    const old=prev.get(id)
    if(!old){added.push(id);continue}
    if(old.route!==j.route){
      const key=JSON.stringify([old.route,j.route])
      if(!moves.has(key))moves.set(key,{from:old.route,to:j.route,paths:[]})
      moves.get(key).paths.push(id)
    }
    if(legacy&&before.report.fingerprint&&before.report.fingerprint===after.report.fingerprint)continue
    if(describe(before,old,legacy)!==describe(after,j,legacy))revised.push(id)
    else if(evidence(before,old,legacy)!==evidence(after,j,legacy))sources.push(id)
  }
  for(const id of prev.keys())if(!now.has(id))removed.push(id)
  return {added,removed,revised,sources,moved:[...moves.values()],...(legacy?{inferenceChanged:true}:{}),
    newStates:Object.keys(after.states).filter(k=>!Object.hasOwn(before.states,k)),
    newActions:Object.keys(after.steps).filter(k=>!Object.hasOwn(before.steps,k))}
}

function checkFrame(f){
  if(f.format!==1||!f.report?.snapshot||!Number.isFinite(Date.parse(when(f)))||
    f.revision!==f.report.head||!Array.isArray(f.journeys)||f.report.paths!==f.journeys.length)
    throw new Error('Incomplete timeline frame for '+f.project)
  if(f.journeys.length)validate(f)
  else if(Object.keys(f.steps).length||Object.keys(f.states).length)throw new Error('Inconsistent empty frame')
  for(const [id,t] of Object.entries(f.steps)){
    if(id!==t.id||!Array.isArray(t.journeys)||!Array.isArray(t.evidence))throw new Error('Incomplete frame action '+id)
  }
}

// Break equal Git timestamps by ancestry. A working copy has a capture time
// and may share its base SHA with many other working copies.
function orderFrames(frames){
  const sorted=frames.sort((a,b)=>Date.parse(when(a))-Date.parse(when(b))||
    Date.parse(a.capturedAt)-Date.parse(b.capturedAt)||a.report.snapshot.localeCompare(b.report.snapshot))
  const commits=new Map(sorted.filter(f=>!f.working&&f.revision).map(f=>[f.revision,f]))
  const ordered=[],seen=new Set()
  function add(f){
    if(!f||seen.has(f))return
    seen.add(f)
    for(const p of f.working?[f.revision]:f.parents||[])add(commits.get(p))
    ordered.push(f)
  }
  sorted.forEach(add)
  return ordered
}

export function timeline(project,records){
  const current=capture(project,null)
  const older=new Map()
  let active=current
  for(const f of records){
    if(f.project!==project.id||!['historical',project.branch].includes(f.branch))continue
    checkFrame(f)
    const legacy=current.report.version===3&&f.report.version===2
    if((!legacy&&f.report.version!==current.report.version)||f.report.parser!==current.report.parser)continue
    if(f.report.snapshot===current.report.snapshot||legacy&&f.revision===current.revision&&
      f.working===current.working&&f.report.fingerprint&&f.report.fingerprint===current.report.fingerprint){
      active={...current,capturedAt:f.capturedAt};continue
    }
    if(!current.working&&!f.working&&current.committedAt&&f.committedAt&&
      Date.parse(f.committedAt)>Date.parse(current.committedAt))continue
    const key=f.report.fingerprint?JSON.stringify([f.branch,f.revision,f.working,f.report.fingerprint]):f.report.snapshot
    if(!older.has(key)||older.get(key).report.version<f.report.version)older.set(key,f)
  }
  if(!older.size)return null
  const ordered=[...orderFrames([...older.values()]).slice(-119),active]
  const list=ordered.map(bridge(ordered))
  const frames=list.map((f,i)=>{
    const previous=list[i-1]
    const meta={key:f.report.snapshot,at:when(f),revision:f.revision,working:f.working,
      count:f.journeys.length,delta:difference(previous,f)}
    if(i===list.length-1)return {...meta,current:true}
    // A historical frame is deliberately self-contained. Older exports
    // without an import inventory are limited to their cited evidence.
    return {...meta,branch:f.branch,report:f.report,layout:f.layout||{},states:f.states,steps:f.steps,
      journeys:f.journeys,dirty:f.dirty||[],imports:f.imports||{},hasImports:!!f.imports}
  })
  // Anchor each state at its most recent position for the whole playback.
  const layout={}
  for(const frame of list)Object.assign(layout,frame.layout||{})
  return {frames,layout}
}
