import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {mkdtempSync,writeFileSync,rmSync,cpSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {run,json} from '../src/model.mjs'
import {capture,difference,readFrames,timeline} from '../src/timeline.mjs'

const root=fileURLToPath(new URL('../examples',import.meta.url))
const spec=json(path.join(root,'workspace.json')).projects[0]
const cli=fileURLToPath(new URL('../cli.mjs',import.meta.url))
const project=(revision='ccccccc',parents=['bbbbbbb'])=>run({...spec,revision,parents,
  branch:'main',committedAt:'2026-05-01T08:00:00Z'},root)
const temp=t=>{
  const dir=mkdtempSync(path.join(tmpdir(),'aviator-time-'))
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  return dir
}
test('Order same-second commits by parent links, collapse repeats and isolate projects and branches',()=>{
  const p=project(),a=capture(project('aaaaaaa',[])),b=capture(project('bbbbbbb',['aaaaaaa']))
  const cache=[capture(p),b,{...b,project:'other'},a,b,
    {...capture(project('eeeeeee')),branch:'feature'}]
  const t=timeline(p,cache)
  assert.deepEqual(t.frames.map(f=>f.revision),['aaaaaaa','bbbbbbb','ccccccc'])
  assert.equal(t.frames.at(-1).current,true)
  assert.equal(t.frames.at(-1).steps,undefined)
  assert.equal(t.frames[0].delta,null)
  assert.deepEqual(t.frames[1].delta.added,[])
  assert.equal(timeline(p,[capture(p)]),null)
  assert.deepEqual(t.frames[0].imports['app/page.jsx'],['app/book.jsx'])
  assert.doesNotMatch(JSON.stringify(t),/Look up a book|scroll position|setSelection\(book\)/)
})
test('Separate movement, changed evidence, a changed reading, appearance and disappearance',()=>{
  const a=capture(project()),b=structuredClone(a),j=b.journeys[0],step=b.steps[j.focus]
  j.route='/new-location'
  step.refs[0].line++
  let d=difference(a,b)
  assert.equal(d.moved[0].to,'/new-location')
  assert.deepEqual(d.sources,[j.id])
  assert.deepEqual(d.revised,[])
  assert.deepEqual(d.added,[])
  step.reading='An alternate control opens a new panel.'
  d=difference(a,b)
  assert.deepEqual(d.revised,[j.id])
  assert.deepEqual(d.sources,[])
  const empty={states:{},steps:{},journeys:[]}
  assert.deepEqual(difference(a,empty).removed,[j.id])
  assert.deepEqual(difference(empty,b).added,[j.id])
  assert.deepEqual(difference(empty,b).newStates,Object.keys(b.states))
})
test('A single scan does not create a scrubber and invalid records cannot silently rewrite history',t=>{
  const dir=temp(t),file=path.join(dir,'history.json'),p=project()
  writeFileSync(file,JSON.stringify({format:1,frames:[capture(p)]}))
  assert.equal(timeline(p,readFrames(file,p.id)),null)
  assert.throws(()=>timeline(p,[{...capture(p),revision:'wrong'}]),/Incomplete/)
  writeFileSync(file,'{}')
  assert.throws(()=>readFrames(file,p.id),/frames array/)
  const deprecated=capture(project('aaaaaaa'))
  deprecated.report.version=0
  assert.equal(timeline(p,[deprecated]),null)
})
test('An offline export can read a snapshot directory and preserve two uncommitted source versions',t=>{
  const dir=temp(t),books=path.join(dir,'books'),scans=path.join(dir,'scans')
  cpSync(path.join(root,'catalog'),books,{recursive:true})
  const scan=()=>JSON.parse(execFileSync(process.execPath,[cli,'scan',books,'--snapshots',scans],{encoding:'utf8'})).projects[0]
  const a=scan()
  assert.equal(a.timeline,undefined)
  const entry=path.join(books,'app/book.jsx')
  writeFileSync(entry,readFileSync(entry,'utf8').replace('Back to results','Close detail'))
  const b=scan(), frames=b.timeline.frames
  assert.equal(frames.length,2)
  assert.deepEqual(frames[1].delta.revised,[a.journeys[0].id])
  assert.equal(frames[0].journeys[0].name,a.journeys[0].name)
  assert.deepEqual(scan().timeline,b.timeline)
  const out=path.join(dir,'viewer.html')
  execFileSync(process.execPath,[cli,'export',books,'--timeline',scans,'--out',out],{stdio:'pipe'})
  const html=readFileSync(out,'utf8')
  assert.match(html,/aria-label="Source snapshot"/)
  const payload=JSON.parse(html.match(/type="application\/json">(.+?)<\/script>/s)[1])
  assert.deepEqual(payload.projects[0].timeline,b.timeline)
  assert.equal(payload.preferDiscovery,true)
})
