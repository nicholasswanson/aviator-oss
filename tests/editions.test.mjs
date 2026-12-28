import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,mkdirSync,rmSync,renameSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {captureCheckpoints} from '../scripts/checkpoints.mjs'
import {publicBook} from '../examples/history/build.mjs'
import {buildEditions} from '../src/editions.mjs'
import {editionAt} from '../web/editions.js'
import {programModel} from '../web/programs.js'
import {returnModel} from '../web/return.js'
import {edit,workspace} from '../src/workspace.mjs'
import {run} from '../src/model.mjs'

const M=programModel(),book=publicBook()
const at=i=>editionAt(book,i,M)
test('every inspected commit has a source, one area per workflow and only contemporaneous customer events',()=>{
  assert.equal(book.frames.length,18)
  const last=buildEditions(book)
  assert.equal(last.counts.routes,115)
  assert.equal(last.customers.flatMap(c=>c.events).length,60)
  assert.equal(last.reading.journeys.length,9)
  for(let i=0;i<18;i++){
    const p=at(i),w=M.blank(),areas=M.areas(p,w)
    assert.equal(M.productAreas(p,w).length,7)
    assert.ok(areas.every(a=>!a.stale))
    assert.ok(p.customers.flatMap(c=>c.events).every(e=>e.date<=book.frames[i].time.slice(0,10)))
    const state=returnModel(p,w,areas)
    assert.equal(state.changes.length,1)
    assert.equal(state.changes[0].state,'In code · release unverified')
    assert.equal(state.checks.length,1)
    assert.equal(state.attention.length,0)
    assert.equal('experiments' in p,false)
    assert.equal(p.period.records[0].head,book.frames[i].head)
    assert.equal(p.reading.revision,p.head)
  }
})
test('a historical map loses future paths and customer activity, even after reading the latest state',()=>{
  const before=at(3),after=at(4)
  assert.ok(!before.reading.journeys.some(j=>j.id==='convert'))
  assert.ok(!before.overview.proposals.some(d=>d.id==='trial'))
  assert.ok(after.reading.journeys.some(j=>j.id==='convert'))
  assert.ok(after.customers.some(c=>c.events.some(e=>e.type==='trial')))
  assert.equal(at(0).counts.routes,101)
  assert.deepEqual(at(0).customers.map(c=>c.id),['b'])
  assert.ok(!at(0).overview.proposals.some(d=>d.id==='choose'))
  assert.ok(at(1).overview.proposals.some(d=>d.id==='choose'))
  assert.ok(at(12).delta.added.some(f=>f.endsWith('links/analytics/page.tsx')))
  assert.ok(at(12).delta.removed.some(f=>f.endsWith('[slug]/analytics/page.tsx')))
  assert.deepEqual(at(3),before)
})
test('the overdue change links to the server and never claims a deployment, a paid invoice or a trial change',()=>{
  const p=at(17),w=M.blank(),areas=M.areas(p,w),r=returnModel(p,w,areas)
  const change=r.changes[0]
  assert.match(change.records[0].files[0],/billing\/cancel\/route.ts$/)
  assert.equal(r.highlights(r.routes.find(j=>j.id==='convert'),[change]).length,0)
  assert.equal(r.highlights(r.routes.find(j=>j.id==='leave'),[change]).length,1)
  assert.equal(p.customers.find(c=>c.id==='e').events.at(-1).type,'fail')
  assert.equal('experiments' in book,false)
  assert.deepEqual(r.tasks,[])
  assert.match(r.rows[1].text,/No active work confirmed/)
  assert.ok(!at(16).overview.proposals.find(d=>d.id==='cancel').outcome.includes('overdue'))
})
test('reject out-of-order versions, missing bindings, conflicting blob versions and fabricated deletions',()=>{
  for(const mutate of [
    b=>b.frames.reverse(),
    b=>b.frames[0].goal='trial',
    b=>b.frames[0].evidence={},
    b=>b.frames[0].pages.bogus=null,
    b=>b.frames[0].evidence[b.routes+Object.keys(b.frames[0].pages)[0]]='0'.repeat(40),
    b=>b.frames[0].evidence['../file']='f'.repeat(40)
  ]){
    const b=structuredClone(book);mutate(b)
    assert.throws(()=>buildEditions(b))
  }
})
test('capture a real rename, preserve a server-only change and import the dated program at just that checkout',t=>{
  const root=mkdtempSync(join(tmpdir(),'edition-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
  git('init','-q');git('config','user.name','Workspace');git('config','user.email','test@example.invalid')
  const folder=join(root,'product/app')
  mkdirSync(join(folder,'checkout'),{recursive:true})
  const write=(n,s)=>writeFileSync(join(folder,n),s)
  const frames=[]
  for(const i of [1,2,3]){
    if(i===1)write('checkout/page.tsx','export default () => <p>Pay now</p>')
    if(i===2)renameSync(join(folder,'checkout'),join(folder,'payment'))
    write('policy.ts','export const limit='+i)
    git('add','.')
    execFileSync('git',['-C',root,'commit','-qm','Review purchase'],{env:{...process.env,GIT_COMMITTER_DATE:'2026-01-0'+i+'T00:00:00Z'}})
    frames.push({head:git('rev-parse','HEAD'),evidence:{'app/policy.ts':null}})
  }
  const spec=captureCheckpoints(root,{root:'product/',routes:'app/',frames})
  assert.equal(spec.frames[1].pages['checkout/page.tsx'],null)
  assert.ok(spec.frames[1].pages['payment/page.tsx'])
  assert.deepEqual(spec.frames[2].pages,{})
  assert.deepEqual(captureCheckpoints(root,spec),spec)
  assert.equal(git('status','--porcelain'),'')
  const p=run({root}),file='product/app/payment/page.tsx'
  const plan={project:p.name,version:1,revision:frames[2].head,goals:[{id:'checkout',name:'Pay',outcome:'Place an order',screenFiles:[file],sources:['product/app/policy.ts']}],programs:[{name:'Pay once',scope:['checkout'],objective:'Avoid duplicates',criteria:'One order',tasks:['Test a retry']}]}
  assert.throws(()=>edit(root,p,{type:'import',value:{...plan,revision:frames[1].head}},0),/Revision mismatch/)
  assert.throws(()=>edit(root,p,{type:'import',value:{...plan,goals:[{...plan.goals[0],screenFiles:['missing']}]}},0),/ambiguous/)
  edit(root,p,{type:'import',value:plan},0)
  const saved=workspace(root)
  assert.equal(saved.programs[0].tasks[0].status,'queued')
  assert.equal(saved.definitions[0].surfaces[0],p.overview.surfaces.find(x=>x.file===file).id)
})
test('export a historical draft with exact filenames and no fabricated local surface IDs',()=>{
  const p=at(17)
  const w=M.change(p,M.blank(),{type:'program',scope:['cancel','payout'],name:'Handle balances',objective:'Pay after cancellation',criteria:'Pay once'},'pay','2026-12-27')
  const portable=M.portable(p,w)
  assert.equal(portable.revision,p.head)
  assert.equal(portable.goals.length,2)
  assert.ok(portable.goals.every(d=>d.screenFiles.length&&!d.surfaces.length))
})
