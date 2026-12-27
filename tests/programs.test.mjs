import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {run} from '../src/model.mjs'
import {model,workspace,edit,dispatch} from '../src/workspace.mjs'
import {applyMap,mapWithAgent,storeMap} from '../src/mapping.mjs'
const home=fileURLToPath(new URL('..',import.meta.url))
const git=(root,...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:'pipe'}).trim()
const put=(root,name,t)=>fs.writeFileSync(path.join(root,name),t)
const commit=(root,msg)=>{git(root,'add','-A');git(root,'-c','core.hooksPath=/dev/null','commit','-qm',msg)}
const cli=(...args)=>execFileSync(process.execPath,[path.join(home,'cli.mjs'),...args],{encoding:'utf8',stdio:'pipe'})
function sample(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'operator-'))
  t.after(()=>fs.rmSync(dir,{force:true,recursive:true}))
  const root=path.join(dir,'books')
  fs.mkdirSync(root)
  git(root,'init','-q','-b','main')
  git(root,'config','user.name','Test')
  git(root,'config','user.email','test@example.invalid')
  put(root,'index.html','<h1>Search</h1><a href="saved.html">Saved</a>')
  put(root,'saved.html','<h1>Saved books</h1>')
  commit(root,'Begin')
  const p=run({root})
  return {root,p,dir}
}
function start(root,p){
  const goals=model.areas(p,workspace(root))
  const w=edit(root,p,{type:'program',name:'Return to reading',objective:'Keep the current book',criteria:'Open it after a reload',scope:goals.map(d=>d.id)},0)
  const a=w.programs[0]
  const next=edit(root,p,{type:'task',id:a.id,prompt:'Remember the book'},w.seq)
  return next.programs[0].tasks[0].id
}
test('Pin a program across two goals, preserve a failed attempt and review a clean revision',async t=>{
  const {root,p}=sample(t),id=start(root,p)
  assert.equal(workspace(root).programs[0].scope.length,2)
  assert.match(model.brief(p,workspace(root),id),/Keep the current book/)
  assert.throws(()=>edit(root,p,{type:'task',id,prompt:'stale'},0),/Another session/)
  const first=await dispatch(root,p,id,{command:process.execPath,args:['-e','process.exit(2)']})
  assert.equal(first.status,'failed')
  const record=await dispatch(root,p,id)
  assert.equal(workspace(root,true).programs[0].tasks[0].status,'running')
  assert.equal(workspace(root).programs[0].tasks[0].history.length,1)
  assert.throws(()=>edit(root,p,{type:'goal',id:'saved',name:'New scope'}),/active review/)
  const report=seen=>edit(root,p,{type:'report',id,evidence:'Reload passed',seen})
  assert.throws(()=>report(),/No changes/)
  put(record.worktree,'index.html','<h1>Find a book</h1>')
  assert.deepEqual(workspace(root,true).programs[0].tasks[0].run.files,['index.html'])
  assert.throws(()=>report(record),/Branch changed/)
  report()
  const accept=()=>edit(root,p,{type:'decision',id,result:'accepted',note:'Verified on the test branch'})
  assert.throws(accept,/fresh evidence/)
  commit(record.worktree,'Restore book')
  assert.throws(accept,/fresh evidence/)
  report()
  put(record.worktree,'saved.html','<h1>Return</h1>')
  assert.equal(workspace(root,true).programs[0].tasks[0].outdated,true)
  commit(record.worktree,'Change after report')
  assert.throws(accept,/fresh evidence/)
  report()
  const a=accept().programs[0]
  assert.equal(a.tasks[0].status,'accepted')
  assert.equal(git(root,'rev-parse','HEAD'),p.head)
  assert.throws(()=>edit(root,p,{...a,type:'program',objective:'Completely different'}),/accepted work/)
  assert.ok(edit(root,p,{type:'close',id:a.id,note:'Checked the outcome'}).programs[0].closed)
  assert.equal(git(root,'status','--porcelain'),'')
  const artifact=path.join(path.dirname(root),'result.html')
  cli('export',root,'-o',artifact)
  assert.doesNotMatch(fs.readFileSync(artifact,'utf8'),/Verified on the test branch|Remember the book|Reload passed/)
})
test('Automatic work is separate from review, rejection is included in the next brief',async t=>{
  const {root,p}=sample(t),id=start(root,p)
  const script="const fs=require('fs');if(!fs.readFileSync(0,'utf8').includes('Remember the book'))process.exit(1);setTimeout(()=>fs.writeFileSync('test.js','// done'),180)"
  const pending=dispatch(root,p,id,{command:process.execPath,args:['-e',script]})
  assert.throws(()=>edit(root,p,{type:'report',id,evidence:'premature'}),/active agent/)
  const result=await pending
  assert.equal(result.status,'review')
  assert.throws(()=>edit(root,p,{type:'decision',id,result:'accepted',note:'looks fine'}),/fresh evidence/)
  edit(root,p,{type:'decision',id,result:'revise',note:'Also handle missing data'})
  const retry=await dispatch(root,p,id)
  assert.match(retry.brief,/Also handle missing data/)
  assert.notEqual(retry.branch,result.branch)
  assert.equal(workspace(root).programs[0].tasks[0].history[0].run.branch,result.branch)
})
test('Portable plans carry only intended scope and queued prompts across checkouts',t=>{
  const {root,p}=sample(t)
  start(root,p)
  const draft=model.portable(p,workspace(root))
  const {root:target,p:project}=sample(t)
  draft.revision=project.head
  const loaded=edit(target,project,{type:'import',value:draft})
  assert.equal(loaded.programs[0].tasks[0].status,'queued')
  assert.deepEqual(loaded.programs[0].scope.length,2)
  draft.goals[0].sources=['../private']
  assert.throws(()=>edit(target,project,{type:'import',value:draft}),/Unknown source/)
  assert.equal(workspace(target).seq,loaded.seq)
})
test('Source drift stays attached to program intent and requires relinking',async t=>{
  const {root,p}=sample(t),id=start(root,p)
  fs.renameSync(path.join(root,'saved.html'),path.join(root,'archive.html'))
  commit(root,'Move the shelf')
  const next=run({root})
  const goal=model.areas(next,workspace(root)).find(d=>d.id==='saved')
  assert.equal(goal.stale,true)
  await assert.rejects(dispatch(root,next,id),/goal evidence/)
  edit(root,next,{type:'goal',id:goal.id,name:'Saved',outcome:'Resume a title',sources:['archive.html']})
  assert.equal(model.areas(next,workspace(root)).find(d=>d.id===goal.id).stale,false)
  assert.match((await dispatch(root,next,id)).brief,/archive.html/)
})
test('Map command checks agent output, keeps the last good proposal and detects stale evidence',t=>{
  const {root,p}=sample(t)
  const input={version:1,project:p.name,revision:p.head,goals:[{id:'read',name:'Read offline',outcome:'Find books without a signal',surfaces:p.overview.surfaces.map(d=>d.id),sources:['index.html']}]}
  const preset=script=>({command:process.execPath,args:['-e',script]})
  const output=mapWithAgent(root,p,preset("const s=require('fs').readFileSync(0,'utf8'); if(!s.includes('index.html'))process.exit(1); console.log("+JSON.stringify(JSON.stringify(input))+")"))
  assert.deepEqual(output,input)
  assert.throws(()=>mapWithAgent(root,p,preset("console.log('OK')")),/Expected a JSON/)
  assert.throws(()=>storeMap(root,p,{...input,revision:'abc'}),/Incorrect map/)
  assert.throws(()=>storeMap(root,p,{...input,goals:[{...input.goals[0],surfaces:['invented']}]}),/Unknown source/)
  assert.throws(()=>mapWithAgent(root,p,preset("require('fs').writeFileSync('edit','unexpected')")),/checkout changed/)
  assert.equal(git(root,'status','--porcelain'),'')
  put(root,'index.html','<h1>New library</h1>')
  commit(root,'Move on')
  const after=run({root})
  applyMap(root,after)
  const list=model.areas(after,workspace(root))
  assert.equal(list[0].id,'read')
  assert.ok(list[0].stale)
  assert.doesNotMatch(cli('scan',root),/Read offline/)
})
test('A product without recognized UI still opens and accepts a source-backed definition',t=>{
  const {root}=sample(t)
  fs.unlinkSync(path.join(root,'index.html'));fs.unlinkSync(path.join(root,'saved.html'))
  put(root,'main.py','def find_book(): pass')
  const p=run({root})
  assert.equal(p.journeys.length,0)
  const w=edit(root,p,{type:'goal',name:'Find a book',outcome:'Choose a title',sources:['main.py']})
  assert.deepEqual(model.areas(p,w)[0].files,['main.py'])
  cli('export',root,'-o',path.join(path.dirname(root),'map.html'))
})

test('Portable product area membership follows reassigned workflow IDs across restarts',t=>{
  const {root,p}=sample(t)
  const before=workspace(root)
  const packet={version:1,project:p.name,revision:p.head,goals:[
    {id:'start',name:'Choose a title',outcome:'Choose a title',sources:['index.html']},
    {id:'end',name:'Save a title',outcome:'Save a title',sources:['saved.html']}],
    productAreas:[{id:'collection',name:'Collection',goals:['start','end']}],
    programs:[{name:'Compare',objective:'Find more',criteria:'Options remain',scope:['start','end'],tasks:[]}]}
  edit(root,p,{type:'import',value:packet},before.seq)
  const next=workspace(root)
  assert.deepEqual(next.productAreas[0].goals,next.programs[0].scope)
  assert.notEqual(next.productAreas[0].goals[0],'start')
  const saved=model.portable(p,next)
  assert.deepEqual(saved.productAreas,next.productAreas)
  assert.throws(()=>edit(root,p,{type:'organize',productAreas:[{id:'bad',name:'Broken',goals:['ghost']}]},next.seq),/Unknown workflow/)
  assert.equal(workspace(root).seq,next.seq)
})
