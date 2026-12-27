import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {mkdtempSync, mkdirSync, writeFileSync, readdirSync, rmSync} from 'node:fs'
import {run,validate,json} from '../src/model.mjs'
import {discover} from '../src/discover.mjs'

const example=fileURLToPath(new URL('../examples/',import.meta.url))
const cli=fileURLToPath(new URL('../cli.mjs',import.meta.url))
const spec=json(path.join(example,'workspace.json')).projects[0]
const scan=files=>discover(new Map(Object.entries(files)))
const library=`export default function Library(){
  const [current,setCurrent]=useState(null)
  if(current)return <article aria-label="Book"><button onClick={()=>setCurrent(null)}>Back</button></article>
  return <button onClick={()=>setCurrent(item)}>Read</button>
}`

test('A child callback connects the detail view to the same list without the profile',()=>{
  const p=run(spec,example)
  const d=run({...spec,profile:'missing.json',replay:[{patchFile:'missing.json'}],
    observations:[{step:p.discovery.journeys[0].focus,result:'invented'}]},example,{onlyDiscovery:true})
  validate(d)
  assert.equal(d.journeys.length,1)
  assert.equal(d.journeys[0].name,'Open book → Back to results')
  assert.deepEqual(d.steps,p.discovery.steps)
  assert.deepEqual(d.journeys,p.discovery.journeys)
  assert.deepEqual(d.states,p.discovery.states)
  assert.deepEqual(d.report,p.discovery.report)
  const [enter,leave]=d.journeys[0].path
  assert.equal(d.steps[enter].from,d.steps[leave].to)
  assert.ok(d.steps[leave].refs.some(r=>r.file==='app/book.jsx'))
  assert.ok(d.steps[leave].refs.some(r=>r.file==='app/page.jsx'))
  assert.ok(p.discovery.comparison.byAction[enter].some(row=>row.id==='open'))
  assert.ok(p.discovery.comparison.unmatched.includes('search'))
  assert.doesNotMatch(JSON.stringify(d),/invented|Look up a book|Compare the title/)
})

test('Independent controls, unsupported modules, unused components and tests create no paths',()=>{
  const result=scan({'app/page.jsx':library.replace('setCurrent(null)','setOther(null)'),
    'app/unrelated.jsx':library,'app/broken/page.tsx':'function () {','tests/fake/page.jsx':library})
  assert.equal(result.report.skipped,1)
  assert.equal(result.report.paths,0)
  assert.deepEqual(result.journeys,[])
  assert.deepEqual(result.steps,{})
  assert.deepEqual(result.states,{})
})

test('A known literal selects its confirmation and deferred work even with runtime guards',()=>{
  const d=scan({
    'app/page.tsx':`import {schedule} from './actions'
    export default function Home(){
      const [notice,setNotice]=useState(null)
      function change(choice){
        setNotice(choice)
        schedule(choice)
      }
      function restore(){ setNotice(null) }
      return <section>
        <button onClick={()=>change('yes')}>Accept</button>
        <button onClick={()=>change('no')}>Reject</button>
        {notice&&<div>{notice==='yes'?'Added to shelf':'Removed from shelf'}
          <button onClick={restore}>Undo</button>
        </div>}
      </section>
    }`,
    'app/actions.ts':`throw new Error("Never execute target code")
    export function schedule(value:string){
      if (online && value==='yes') after(()=>sendReceipt())
    }`})
  validate(d)
  assert.equal(d.report.paths,2)
  const byName=Object.fromEntries(d.journeys.map(j=>[j.name,d.steps[j.path[0]]]))
  const yes=byName['Accept → Undo'],no=byName['Reject → Undo']
  assert.equal(d.states[yes.to],'Added to shelf')
  assert.equal(d.states[no.to],'Removed from shelf')
  assert.ok(yes.refs.some(r=>r.role==='Deferred work'&&r.file==='app/actions.ts'))
  assert.ok(no.refs.every(r=>r.role!=='Deferred work'))
  assert.ok(yes.refs.some(r=>r.role==='Function call'))
  assert.doesNotMatch(JSON.stringify(d),/Never execute target code/)
})

test('Connect a view selector to a download and cite the test separately',()=>{
  const d=scan({
    'app/music/page.jsx':`export default function Library(){
      const [view,setView]=useState('tiles')
      const modes=[['list','List'],['tiles','Tiles']]
      function exportAll(){ link.download='export.csv' }
      return <main><Tabs onChange={setView} />
        {view==='list'?<section><button onClick={exportAll}>Export CSV</button></section>:<Tiles/>}
      </main>
    }`,
    'tests/export.spec.ts':"await page.goto('/music')\nawait page.getByText('Export CSV').click()"
  })
  validate(d)
  assert.equal(d.journeys[0].name,'Show List → Export CSV')
  assert.equal(d.journeys[0].checked,1)
  assert.equal(d.report.linkedTests,1)
  assert.ok(d.steps[d.journeys[0].focus].refs.some(r=>r.role==='Test interaction'&&r.line===2))
})

test('URL history paths require a matching key on both sides',()=>{
  const provider=`export default function Owner(){
    function openItem(id){
      url.searchParams.set('record',id)
      if(current)window.history.replaceState(null,'',url)
      else window.history.pushState(null,'',url)
    }
    function closeItem(){ url.searchParams.delete('record');window.history.replaceState(null,'',url) }
    return <RecordPanel onClose={closeItem}/>
  }`
  const runWith=body=>scan({
    'app/page.jsx':`import {useOverlay} from './provider'
    export default function Home(){
      const {openItem}=useOverlay()
      return <button onClick={()=>openItem(item)}>View</button>
    }`,
    'app/provider.jsx':body
  })
  const d=runWith(provider)
  validate(d)
  assert.deepEqual(d.journeys.map(j=>j.name),['Open record → Close','Open record → Switch record → Close'])
  assert.equal(runWith(provider.replace("delete('record')","delete('other')")).report.paths,0)
})

test('Literal links require a reciprocal route',()=>{
  const pages={'app/page.jsx':'export default function App(){return <a href="/books?new">Browse</a>}',
    'pages/books.jsx':'export default function Books(){return <Link href="/">Home</Link>}'}
  const d=scan(pages)
  validate(d)
  assert.ok(d.journeys.some(j=>j.name==='Browse → Home'))
  assert.equal(scan({...pages,'pages/books.jsx':'export default function Books(){return <main/>}'}).report.paths,0)
})

test('Preserve empty runs and path identity across line moves without modifying prior snapshots',t=>{
  const dir=mkdtempSync(path.join(tmpdir(),'aviator-frames-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const app=path.join(dir,'app'),frames=path.join(dir,'.aviator')
  mkdirSync(app)
  const trigger=body=>{
    writeFileSync(path.join(app,'page.jsx'),body)
    return JSON.parse(execFileSync(process.execPath,[cli,'discover',dir,'--snapshots',frames],{encoding:'utf8'})).projects[0]
  }
  const files=()=>readdirSync(frames,{recursive:true}).filter(f=>f.endsWith('.json'))
  const empty=trigger('export default function Home(){return <h1>Library</h1>}')
  assert.equal(empty.report.paths,0)
  assert.equal(empty.journeys.length,0)
  const original=trigger(library)
  const before=files().map(f=>json(path.join(frames,f)))
  assert.equal(before.length,2)
  assert.equal(trigger(library).report.snapshot,original.report.snapshot)
  assert.deepEqual(files().map(f=>json(path.join(frames,f))),before)
  const shifted=trigger('\n\n'+library)
  assert.equal(files().length,3)
  assert.notEqual(shifted.report.snapshot,original.report.snapshot)
  assert.deepEqual(shifted.journeys,original.journeys)
  const first=original.journeys[0].focus
  assert.equal(shifted.steps[first].refs[0].line,original.steps[first].refs[0].line+2)
  assert.notEqual(trigger(library.replace('>Back<','>Return<')).report.snapshot,original.report.snapshot)
})

test('A thin route change preserves the path identity, while two live entries stay distinct',()=>{
  const ui='components/library.jsx'
  const entry="import View from '@/components/library'; export default function Page(){return <View/>}"
  const old=scan({[ui]:library,'app/preview/page.jsx':entry})
  const moved=scan({[ui]:library,'app/books/page.jsx':entry})
  const shared=scan({[ui]:library,'app/preview/page.jsx':entry,'app/books/page.jsx':entry})
  assert.equal(moved.journeys[0].route,'/books')
  assert.equal(old.journeys[0].id,moved.journeys[0].id)
  assert.deepEqual(old.journeys[0].path,moved.journeys[0].path)
  assert.equal(new Set(shared.journeys.map(j=>j.id)).size,2)
})
