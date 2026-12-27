import {readFileSync} from 'node:fs'
import {git,testFile} from './source.mjs'
import {programModel} from '../web/programs.js'

const ID=/^[a-zA-Z][\w-]{0,79}$/
const SHA=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/
const assert=(ok,error)=>{if(!ok)throw Error(error)}
const label=(s,n=220)=>{
  assert(typeof s==='string'&&s.trim()&&s.length<=n,'Expected a short, nonempty description.')
  return s.trim()
}
const array=(a,n=100)=>{assert(Array.isArray(a)&&a.length<=n,'Invalid list size.');return a}
function day(s){
  assert(typeof s==='string'&&Number.isFinite(Date.parse(s)),'Invalid activity date.')
  return s
}
const id=x=>{assert(typeof x==='string'&&ID.test(x),'Invalid identifier.');return x}
const unique=rows=>{assert(new Set(rows.map(r=>r.id)).size===rows.length,'Duplicate identifier.');return rows}

// Preserve chronology and attribution without scanning every historical patch.
// Only marked publications can be called releases. Git alone supplies no such evidence.
export function activityLog(root,p){
  const raw=git(root,'log','--first-parent','--diff-merges=first-parent','--no-renames','--no-ext-diff','--no-textconv','--name-only','--max-count=401','--since=36 days ago','--format=%x1e%H%x00%cI%x00%s','HEAD','--')
  const records=raw.split('\x1e').filter(Boolean).map(block=>{
    const [line,...names]=block.split('\n'),[head,time,subject]=line.split('\0')
    if(!SHA.test(head)||!Number.isFinite(Date.parse(time)))return null
    const files=names.filter(Boolean)
    const paths=files.filter(f=>Object.hasOwn(p.imports,f)).slice(0,100)
    const support=files.length>0&&files.every(f=>testFile(f)||/\.(md|lock|txt)$|(?:^|\/)(?:\.github|docs|public\/data)\//i.test(f))
    return {head,time,subject:(subject||'').slice(0,180),files:paths,support}
  }).filter(Boolean)
  return {source:'git',records:records.slice(0,400),partial:records.length>400||git(root,'rev-parse','--is-shallow-repository')==='true'}
}

// Optional evidence from the operator. Never load this from an untrusted target by convention.
export function periodSource(file,p){
  const input=JSON.parse(readFileSync(file,'utf8'))
  const demo=input.demo===true
  assert(input.revision===p.head&&input.project===p.name,'Period evidence is for a different project or revision.')
  const asOf=day(input.asOf)
  const utcOffset=input.utcOffset??0
  assert(Number.isInteger(utcOffset)&&Math.abs(utcOffset)<=840,'Invalid UTC offset.')
  assert(!input.since||Date.parse(day(input.since))<=Date.parse(asOf),'History starts after the snapshot.')
  const records=array(input.records||[],500).map(r=>{
    assert(typeof r.head==='string'&&(demo?ID.test(r.head):SHA.test(r.head)),'Invalid history reference.')
    assert(Date.parse(day(r.time))<=Date.parse(asOf),'Activity is newer than the snapshot.')
    return {head:r.head,time:r.time,subject:label(r.subject),files:array(r.files||[]).filter(f=>Object.hasOwn(p.imports,f)),support:!!r.support,
      deployment:r.deployment?label(r.deployment,120):null}
  })
  assert(new Set(records.map(r=>r.head)).size===records.length,'Duplicate history record.')
  const drafts=array(input.drafts||[]).map(d=>({title:label(d.title),updated:day(d.updated),goal:id(d.goal),number:Number.isSafeInteger(d.number)?d.number:null}))
  assert(drafts.every(d=>Date.parse(d.updated)<=Date.parse(asOf)),'Draft is newer than snapshot.')
  const simulated=demo?array(input.work||[]).map(x=>({goal:id(x.goal),summary:label(x.summary)})):[]
  return {source:demo?'example':'snapshot',asOf,utcOffset,records,pulls:input.pulls===true,releases:input.releases===true,partial:input.partial!==false,drafts,simulated,scope:label(input.scope,200),since:input.since?day(input.since):null}
}

export function validateReading(value,p,items){
  const productAreas=programModel().validateAreas(value.productAreas??[],items)
  if(value.journeys==null||Array.isArray(value.journeys)&&!value.journeys.length){
    assert(!value.impact?.length&&!value.decisions?.length,'Changes and checks need a journey.')
    if(!productAreas.length)return null
  }
  const goals=new Set(items.map(i=>i.id))
  const goal=key=>{assert(goals.has(key),'The journey cites an unknown workflow.');return key}
  const journeys=unique(array(value.journeys??[],30).map(j=>{
    const stages=array(j.stages,10).map(s=>({label:label(s.label,56),goal:goal(s.goal)}))
    assert(stages.length>=2,'A journey needs a beginning and an outcome.')
    return {id:id(j.id),name:label(j.name,110),outcome:label(j.outcome,240),stages}
  }))
  const validateLink=x=>{
    const j=journeys.find(v=>v.id===x.journey)
    assert(j?.stages.some(s=>s.goal===x.goal),'Link the update to a workflow within its journey.')
    return {journey:j.id,goal:x.goal}
  }
  const records=p.period?.records||[]
  for(const x of [...(p.period?.drafts||[]),...(p.period?.simulated||[])])goal(x.goal)
  const impact=unique(array(value.impact||[]).map(x=>{
    const refs=[...new Set(array(x.refs,40))]
    assert(refs.length&&refs.every(k=>records.some(r=>r.head===k)),'An impact needs indexed revisions.')
    const d=items.find(d=>d.id===x.goal)
    const included=records.filter(r=>refs.includes(r.head))
    assert(included.some(r=>!r.support),'Maintenance alone cannot demonstrate a user change.')
    assert(!included.some(r=>r.support&&r.deployment),'A supporting release cannot establish product impact.')
    const touched=included.filter(r=>!r.support).flatMap(r=>r.files)
    assert(touched.some(f=>Object.hasOwn(d?.stamps||{},f)),'No impact evidence overlaps the cited workflow.')
    return {id:id(x.id),...validateLink(x),summary:label(x.summary),refs}
  }))
  const decisions=unique(array(value.decisions||[],40).map(x=>{
    const d=items.find(d=>d.id===x.goal)
    assert(typeof x.file==='string'&&Object.hasOwn(d?.stamps||{},x.file),'A question needs linked source evidence.')
    const item={id:id(x.id),...validateLink(x),question:label(x.question,160),reason:label(x.reason,210),file:x.file}
    if(x.shared===true){
      assert(journeys.filter(j=>j.stages.some(s=>s.goal===x.goal)).length>1,'A shared check must refer to a workflow in multiple journeys.')
      item.shared=true
    }
    return item
  }))
  return {purpose:value.purpose?label(value.purpose,125):null,productAreas,journeys,impact,decisions,revision:p.head}
}
