import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {fileURLToPath} from 'node:url'
import {activityLog,periodSource,validateReading} from '../src/period.mjs'
import {returnModel} from '../web/return.js'
import {model,edit,workspace} from '../src/workspace.mjs'
import {run,json} from '../src/model.mjs'
import {applyMap} from '../src/mapping.mjs'

const dir=fileURLToPath(new URL('../examples/',import.meta.url))
function load(){
  const s=json(path.join(dir,'demo.json')).projects[0],p=run(s,dir)
  p.period=periodSource(path.join(dir,s.period),p)
  applyMap(path.join(dir,s.root),p,path.join(dir,s.proposal))
  const w=model.blank()
  const areas=()=>model.areas(p,w)
  const read=opts=>returnModel(p,w,areas(),opts)
  return {p,w,areas,read,proposal:json(path.join(dir,s.proposal))}
}
function setup(t){
  const base=fs.mkdtempSync(path.join(os.tmpdir(),'return-'))
  t.after(()=>fs.rmSync(base,{recursive:true,force:true}))
  const root=path.join(base,'books')
  fs.mkdirSync(root)
  const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
  git('init','-q','-b','main')
  git('config','user.name','Test')
  git('config','user.email','test@example.invalid')
  function add(file,content,message){
    fs.writeFileSync(path.join(root,file),content)
    git('add',file)
    git('commit','-qm',message)
    return git('rev-parse','HEAD')
  }
  const head=add('index.html','<h1>Search</h1>','private sample subject')
  return {root,base,add,git,head}
}
test('Start from the complete journey and retain which workflow supports each claim',()=>{
  const {read}=load(),r=read()
  assert.equal(r.routes.length,1)
  assert.deepEqual(r.first.stages.map(s=>s.goal),['goal-1','goal-2','goal-3'])
  assert.equal(r.range,'Dec 20 – Dec 26')
  assert.equal(r.rows[0].label,'Example release · Dec 22')
  assert.match(r.rows[1].text,/shorter practice/)
  assert.equal(r.rows[2].state,'Suggested check')
  assert.equal(r.attention.length,0)
})
test('A bundle spanning days is counted once at its last contributing revision',()=>{
  const {p,read}=load()
  const change=p.reading.impact[0]
  p.period.source='git'
  p.period.records.push({head:'earlier',time:'2026-12-17T18:00:00Z',files:['deck.mjs']})
  change.refs.push('earlier')
  assert.equal(read().changes.length,1)
  assert.match(read().rows[0].label,/In code · release unverified/)
  p.period.records[0].deployment='operator-provided-receipt'
  assert.equal(read().rows[0].label,'Released · Dec 22')
  const after=Date.parse(p.period.records[0].time)
  assert.equal(read({after}).changes.length,0)
  assert.equal(read({after}).tasks.length,1)
  assert.equal(read({after}).checks.length,1)
  p.period.records.pop()
  assert.equal(read().changes.length,0)
  assert.equal(read().unclassified.length,1)
})
test('Snapshots retain the original calendar at midnight and separate older evidence',()=>{
  const {p,read}=load()
  Object.assign(p.period,{source:'snapshot',utcOffset:-480,asOf:'2026-12-27T06:00:00Z',since:'2026-12-20T08:00:00Z',releases:true})
  p.period.records[0].time='2026-12-20T07:59:59Z'
  p.period.records[0].deployment='release'
  assert.equal(read().range,'Dec 20 – Dec 26')
  assert.equal(read().changes.length,0)
  assert.match(read().rows[0].detail,/Last release · Dec 19/)
  assert.equal(read({days:28}).changes.length,1)
  assert.equal(read({days:28}).partial,true)
  p.period.records[0].time=p.period.since
  assert.equal(read().changes.length,1)
})
test('Reject fabricated revision, missing stage, unrelated goal, maintenance and unsupported question',()=>{
  const {p,proposal}=load()
  const validate=x=>validateReading(x,p,p.overview.proposals)
  const bad=(mutate,re)=>{const x=structuredClone(proposal);mutate(x);assert.throws(()=>validate(x),re)}
  bad(x=>x.impact[0].refs=['missing'],/indexed/)
  bad(x=>x.journeys[0].stages.splice(1),/beginning/)
  bad(x=>x.journeys[0].stages[0].goal='missing',/unknown/)
  bad(x=>x.journeys[0].stages.pop(),/within its journey/)
  bad(x=>x.decisions[0].file='unknown.js',/linked source/)
  p.period.records[0].files=['not-linked.mjs']
  assert.throws(()=>validate(proposal),/overlaps/)
  p.period.records[0].support=true
  assert.throws(()=>validate(proposal),/Maintenance/)
  assert.equal(validate({version:1,goals:[]}),null)
})
test('A stale question leaves the decision queue while its change remains history',()=>{
  const {p,read}=load()
  p.overview.stamps['deck.mjs']='new'
  const r=read()
  assert.equal(r.checks.length,0)
  assert.match(r.rows[2].text,/Recheck/)
  assert.match(r.rows[0].detail,/changed/)
})
test('Open draft, unavailable feed, planning, running, review, stale proof and acceptance are distinct',()=>{
  const {p,w,read}=load()
  Object.assign(p.period,{source:'snapshot',simulated:[],drafts:[{goal:'goal-2',updated:'2026-11-18T12:00:00Z',title:'Practice'}]})
  assert.equal(read().tasks.length,0)
  assert.match(read().rows[1].text,/unavailable/)
  delete p.period.drafts
  assert.doesNotMatch(read().rows[1].text,/No open pull/)
  p.period.pulls=true
  assert.match(read().rows[1].text,/No open pull/)
  const task={id:'t',status:'queued',question:'Keep past results?'}
  w.programs.push({id:'a',name:'Practice',objective:'Reduce repeat effort',scope:['goal-2'],tasks:[task]})
  assert.equal(read().tasks.length,0)
  assert.equal(read().rows[1].state,'Queued')
  task.status='running'
  task.run={base:p.head,files:[]}
  assert.equal(read().rows[1].state,'Branch prepared')
  task.run.files=['deck.mjs']
  assert.equal(read().rows[1].state,'Working branch')
  task.run.automatic=true
  assert.equal(read().rows[1].state,'Agent run')
  task.status='review'
  assert.equal(read().tasks.length,0)
  assert.equal(read().rows[2].text,task.question)
  assert.equal(read().rows[2].detail,'Reduce repeat effort')
  assert.equal(read().extra[2],0)
  task.outdated=true
  assert.equal(read().rows[2].state,'Recheck branch')
  task.outdated=false
  task.status='accepted'
  task.reviewedAt=p.period.asOf
  assert.equal(read().attention.length,0)
  assert.match(read().rows[0].label,/Accepted · release unverified/)
})
test('Scoping a journey keeps work on another journey separate',()=>{
  const {p,read}=load()
  const [a,b,c]=p.reading.journeys[0].stages
  p.reading.journeys[0].stages=[a,c]
  p.reading.journeys.push({id:'practice',stages:[a,b]})
  assert.equal(read().tasks.length,1)
  assert.equal(read({focus:'words'}).rows[1].goals,undefined)
  assert.equal(read({focus:'practice'}).rows[0].goals,undefined)
  assert.equal(read({focus:'practice'}).rows[1].goals[0],'goal-2')
})
test('Operator scope and review question survive a portable plan with remapped workflow IDs',t=>{
  const {root}=setup(t)
  const p=run({root})
  let w=edit(root,p,{type:'goal',name:'Compare',outcome:'Compare books',sources:['index.html']})
  const goal=w.definitions[0].id
  const route={type:'route',name:'Find a book to read',outcome:'Choose a book',stages:[{goal,label:'Search'},{goal,label:'Choose'}]}
  assert.throws(()=>edit(root,p,{...route,stages:[]}),/two/)
  w=edit(root,p,route)
  w=edit(root,p,{type:'program',name:'Compare',objective:'Find one book',criteria:'Preserve position',scope:[goal]})
  w=edit(root,p,{type:'task',id:w.programs[0].id,prompt:'Help compare',question:'Keep a history?'})
  const packet=model.portable(p,w)
  const id=packet.goals[0].id='elsewhere'
  packet.programs[0].scope=[id]
  packet.journeys[0].stages.forEach(s=>s.goal=id)
  edit(root,p,{type:'import',value:packet})
  const saved=workspace(root),task=saved.programs[0].tasks[0]
  assert.equal(saved.routes[0].stages[0].goal,saved.programs[0].scope[0])
  assert.notEqual(saved.routes[0].stages[0].goal,id)
  assert.equal(task.status,'queued')
  assert.match(model.brief(p,saved,task.id),/Keep a history/)
})
test('First-parent history retains supporting activity and explicit exports restrict the log to cited entries',t=>{
  const {root,base,add,head}=setup(t)
  add('README.md','Documentation','private maintenance subject')
  const p=run({root})
  const {records}=activityLog(root,p)
  assert.equal(records.length,2)
  assert.equal(records[0].support,true)
  assert.deepEqual(records[1].files,['index.html'])
  const proposal={version:1,project:p.name,revision:p.head,goals:[{id:'book',name:'Choose a book',outcome:'Choose a book',sources:['index.html']}],
    journeys:[{id:'read',name:'Choose a book',outcome:'Choose a book',stages:[{label:'Browse',goal:'book'},{label:'Choose',goal:'book'}]}],
    impact:[{id:'find',goal:'book',journey:'read',summary:'Find suitable titles',refs:[head]}]}
  const pathTo=path.join(base,'map.json'),out=path.join(base,'index.html')
  fs.writeFileSync(pathTo,JSON.stringify(proposal))
  execFileSync(process.execPath,[path.join(dir,'..','cli.mjs'),'export',root,'--proposal',pathTo,'-o',out],{stdio:'pipe'})
  const payload=JSON.parse(fs.readFileSync(out,'utf8').split('id="payload"')[1].split('>')[1].split('</script')[0])
  assert.equal(payload.projects[0].period.records.length,1)
  assert.equal(payload.projects[0].period.records[0].subject,'Cited revision')
})

test('A shared check must have direct evidence and actually span distinct journeys',()=>{
  const s=json(path.join(dir,'demo.json')).projects.find(x=>x.id==='florist')
  const p=run(s,dir)
  p.period=periodSource(path.join(dir,s.period),p)
  applyMap(path.join(dir,s.root),p,path.join(dir,s.proposal))
  const w=model.blank(),areas=model.areas(p,w)
  const a=returnModel(p,w,areas)
  assert.equal(a.routes.length,2)
  assert.equal(a.checks.length,1)
  assert.equal(a.rows[2].label,'Worth checking')
  assert.equal(a.attention.length,0)
  for(const j of a.routes)assert.equal(a.highlights(j,a.checks).length,1)
  const value=json(path.join(dir,s.proposal))
  const one=value.journeys[0].stages[0].goal
  const items=value.goals.map(g=>({...g,stamps:Object.fromEntries(g.sources.map(k=>[k,true]))}))
  value.decisions[0].goal=one
  value.decisions[0].file='index.html'
  assert.throws(()=>validateReading(value,p,items),/multiple journeys/)
  delete value.decisions[0].shared
  assert.equal(validateReading(value,p,items).decisions.length,1)
  value.decisions[0].file='unknown.js'
  assert.throws(()=>validateReading(value,p,items),/source evidence/)
})
