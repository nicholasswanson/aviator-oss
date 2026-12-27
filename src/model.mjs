import {overview} from './overview.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {readSources,indexSources,draft,digest,gitInfo,git} from './source.mjs'
import {discover,compareEvidence,initialLayout} from './discover.mjs'
import {analyzeChange,parseDiff,revisionChange} from './history.mjs'

export function validate(profile) {
  const {states,steps,journeys}=profile
  if (!states||!steps||!journeys?.length)throw new Error('Expected states, steps and journeys')
  const valid=k=>typeof k==='string'&&/^[\w.-]+$/.test(k)&&!['__proto__','constructor','prototype'].includes(k)
  for(const id of Object.keys(states))if(!valid(id)||typeof states[id]!=='string')throw new Error('Bad state '+id)
  for(const [id,t] of Object.entries(steps)){
    if(!valid(id)||!t.name||!Object.hasOwn(states,t.from)||(t.to!=null&&!Object.hasOwn(states,t.to)))throw new Error('Invalid transition '+id)
    if(!t.refs?.length)throw new Error('Missing evidence for '+id)
    for(const ref of t.refs)if(typeof ref.file!=='string'||(!ref.find&&!ref.line))throw new Error('Invalid source reference for '+id)
  }
  const js=new Set()
  for(const j of journeys){
    if(!valid(j.id)||js.has(j.id)||!j.path?.length||!j.name)throw new Error('Invalid journey '+j.id)
    if(j.focus&&!j.path.includes(j.focus))throw new Error('Focus outside journey '+j.id)
    js.add(j.id)
    let last
    for (const id of j.path) {
      if(!Object.hasOwn(steps,id))throw new Error('Missing transition '+id)
      if(last && steps[last].to!==steps[id].from)throw new Error('Disconnected path '+last+' → '+id)
      last=id
    }
  }
}
function anchor(ref,files) {
  let {file,line=1,find}=ref, matched='exact'
  if(find){
    let offset=files.get(file)?.indexOf(find)??-1
    if(offset<0) {
      const alternatives=[...files.keys()].filter(f=>f!==file&&files.get(f).includes(find))
      if (!files.has(file)&&alternatives.length===1) {
        file=alternatives[0];offset=files.get(file).indexOf(find);matched='moved'
      } else return {file,line:null,matched:'missing'}
    }
    line=files.get(file).slice(0,offset).split('\n').length
  }
  if(!files.has(file)||line<1||files.get(file).split('\n').length<line)return {file,line:null,matched:'missing'}
  const fingerprint=digest(files.get(file))
  if(matched==='exact' && ref.fingerprint && ref.fingerprint!==fingerprint)matched='revised'
  return {file,line,matched,role:ref.role||'Source',fingerprint}
}
export function analyze({files,profile,spec={},head='',branch='',revisions=[],skipped=[],dirty=[],allowEmpty=false}) {
  const index=indexSources(files)
  profile=profile||draft(index,files)
  if(!allowEmpty||profile.journeys?.length)validate(profile)
  const steps={}
  const memberships=new Map()
  for(const j of profile.journeys) for(const id of new Set(j.path)){
    if(!memberships.has(id))memberships.set(id,[])
    memberships.get(id).push(j.id)
  }
  const counts=new Map()
  for(const c of index.controls)counts.set(c.file,(counts.get(c.file)||0)+1)
  const routes=index.routes.map(p=>({...p,signals:counts.get(p.file)||0}))
  const status=Array.from(files,([k,v])=>[k,digest(v)])
  const fingerprint=digest(JSON.stringify(status))
  for(const [id,item] of Object.entries(profile.steps)) {
    const refs=item.refs.map(a=>anchor(a,files))
    const needsCheck=refs.some(a=>a.matched!=='exact'||dirty.includes(a.file))
    const evidence=(spec.observations??[]).filter(o=>o.step===id).map(o=>({
      ...o,current:!!(head&&o.revision===head&&!needsCheck&&!dirty.length&&(!o.fingerprint||o.fingerprint===fingerprint))
    }))
    steps[id]={...item,id,refs,needsCheck,evidence,journeys:memberships.get(id)||[]}
  }
  const changes=revisions.map(r=>analyzeChange(r,profile)).sort((a,b)=>Number(b.working)-Number(a.working)||(Date.parse(b.time)||0)-(Date.parse(a.time)||0))
  const repo=/^[\w.-]+\/[\w.-]+$/.test(spec.repo||'')?spec.repo:null
  return {
    id:spec.id||digest(spec.repo||spec.name||'map'),name:spec.name||'Project',repo,head,branch,
    fingerprint,preview:spec.preview||null,scope:spec.scope||'Local source tree',dirty,generated:!!profile.generated,
    counts:{files:files.size,routes:routes.length,controls:index.controls.length,links:Object.values(index.imports).flat().length,skipped:skipped.length},
    layout:profile.layout||{},states:profile.states,steps,journeys:profile.journeys,routes,controls:index.controls,imports:index.imports,changes
  }
}

export const json=file=>JSON.parse(fs.readFileSync(file,'utf8'))
function indexIsEmpty(files){
  const {routes,controls}=indexSources(files)
  return !routes.length&&!controls.length
}
export function run(spec,dir=process.cwd(),{onlyDiscovery=false}={}){
  const root=path.resolve(dir,spec.root||'.'), {files,skipped}=readSources(root)
  const info=gitInfo(root)
  const found=discover(files)
  if(!found&&onlyDiscovery)throw new Error('Install the discovery parser first with npm ci --ignore-scripts.')
  const profile=!onlyDiscovery&&spec.profile?json(path.resolve(dir,spec.profile)):null
  const head=info?.head||spec.revision||''
  const branch=info?.branch||spec.branch||'snapshot'
  const revisions=[],dirty=[]
  if(info) {
    const patches=parseDiff(git(root,'diff','--no-ext-diff','--no-textconv','--unified=1','HEAD','--'))
    const extra=git(root,'ls-files','--others','--exclude-standard').split('\n').filter(f=>files.has(f))
    const changed=[...patches,...extra.map(file=>({file,patch:''}))]
    dirty.push(...changed.map(c=>c.file))
    if(dirty.length)revisions.push({working:true,head:'working',base:head,files:changed})
  }
  for(const r of onlyDiscovery?[]:spec.replay||[]){
    const rev=typeof r==='string'?{head:r}:r
    if (rev.patchFile) {
      const data=json(path.resolve(dir,rev.patchFile))
      if(data.head!==rev.head)throw new Error('Revision mismatch in '+rev.patchFile)
      revisions.push({...data,check:rev.check,note:rev.note})
    } else revisions.push({...revisionChange(root,rev.head),check:rev.check,note:rev.note})
  }
  if(info&&!onlyDiscovery&&!spec.replay){
    const history=git(root,'log','--format=%H','--max-count=7','--no-merges').split('\n')
    for(const ref of history.slice(0,-1))revisions.push(revisionChange(root,ref))
  }
  const shared={files,head,branch,revisions,skipped,dirty}
  const base={name:path.basename(root),...spec}
  // A discovery run with zero connected paths is a valid historical frame.
  // The normal viewer can still offer individual controls as unverified leads.
  const inferred=onlyDiscovery||found?.journeys.length?{...found,layout:initialLayout(found.states,found.steps)}:null
  const empty=!inferred&&!profile&&indexIsEmpty(files)
  const original=analyze({...shared,profile:profile||inferred||(empty?{generated:true,states:{},steps:{},journeys:[]}:null),spec:profile?base:{...base,observations:[]},allowEmpty:onlyDiscovery||empty})
  original.overview=overview(files,original)
  original.purpose=spec.purpose||null
  original.checkout=!!info
  if(!found)return original
  const derived=profile&&inferred?analyze({...shared,profile:inferred,spec:{...base,observations:[]}}):original
  const {states,steps,journeys,layout,changes}=derived
  const snapshot=digest(JSON.stringify([original.id,head,branch,original.fingerprint,found.report.version,found.report.parser]))
  const report={...found.report,snapshot,head,branch,fingerprint:original.fingerprint,
    committedAt:info?info.committedAt:spec.committedAt||null,parents:info?info.parents:spec.parents||null}
  if(!profile){
    original.report=report
    return original
  }
  if(!inferred){
    original.discovery={report,journeys:[],steps:{},states:{},generated:true}
    return original
  }
  original.discovery={report,layout,states,steps,journeys,changes,generated:true,comparison:compareEvidence(derived,original)}
  return original
}
