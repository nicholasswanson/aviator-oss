import {test} from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../src/source.mjs'
import {discover,initialLayout} from '../src/discover.mjs'
import {analyze,validate} from '../src/model.mjs'
import {capture,difference,timeline} from '../src/timeline.mjs'
import {analyzeChange} from '../src/history.mjs'

const file='app/page.jsx'
const catalog=`export default function Catalog({books}){
  const [selection,setSelection]=useState(null)
  const [limit,setLimit]=useState(10)
  const [sort,setSort]=useState('title')
  const eligible=books.filter(book=>book.price<=limit&&book.sort)
  const selectedBook=eligible.find(book=>book.id===selection)
  function openBook(id){setSelection(id)}
  function clearSelection(){setSelection(null)}
  return <main>
    <input aria-label="Price" style={{width:160}} value={limit} onChange={e=>{setLimit(e.target.value);setSelection(null)}}/>
    <select aria-label="Order" onChange={e=>setSort(e.target.value)}/>
    {eligible.map(book=><button onClick={()=>openBook(book.id)}>{book.title}</button>)}
    {selectedBook&&<article aria-label="Details">
      <button onClick={clearSelection}>Back</button>
    </article>}
  </main>
}`
function scan(body=catalog,head='aaaaaaa'){
  const files=new Map([[file,body]]),profile=discover(files)
  validate(profile)
  profile.layout=initialLayout(profile.states,profile.steps)
  const p=analyze({files,profile,head,branch:'main',spec:{id:'catalog'}})
  p.report={...profile.report,head,fingerprint:p.fingerprint,snapshot:digest(head+body)}
  return p
}
const before=capture(scan())
const editPath=before.journeys.find(j=>j.name==='Open book → Change price')
const afterReset=code=>capture(scan(catalog.replace(';setSelection(null)}}/>',';'+code+'}}/>')))
function assertSingleRevision(next){
  const delta=difference(before,next)
  assert.deepEqual(delta.revised,[editPath.id])
  for(const k of ['added','removed','newActions','sources'])assert.deepEqual(delta[k],[],k)
  assert.equal(next.steps[editPath.focus].to,null)
}

test('An internal callback rename preserves both paths and a dynamic control title',()=>{
  const next=capture(scan(catalog.replaceAll('openBook','inspectDetails').replaceAll('clearSelection','dismiss')))
  const d=difference(before,next)
  assert.equal(before.journeys.length,2)
  assert.deepEqual(next.journeys.map(j=>[j.id,j.path,j.name]),before.journeys.map(j=>[j.id,j.path,j.name]))
  assert.deepEqual(d.revised,[])
  assert.deepEqual(d.newActions,[])
  assert.equal(d.sources.length,2)
})

test('A presentation change scopes the patch to the control, without a timeline alert',()=>{
  const body=catalog.replace('width:160','width:190')
  const d=difference(before,capture(scan(body)))
  for(const k of ['added','removed','revised','sources'])assert.deepEqual(d[k],[],k)
  const line=s=>s.split('\n').find(l=>l.includes('width:'))
  const change=analyzeChange({files:[{file,patch:'-'+line(catalog)+'\n+'+line(body)}]},discover(new Map([[file,body]])))
  assert.deepEqual(change.categories,['Presentation'])
  assert.deepEqual(change.steps,[editPath.focus])
  assert.deepEqual(change.journeys,[editPath.id])
  assert.equal(change.related.length,2)
  assert.doesNotMatch(JSON.stringify(change),/width|setLimit/)
})

test('An unrelated patch remains searchable without highlighting every action in the module',()=>{
  const change=analyzeChange({files:[{file,patch:'+const [theme,setTheme]=useState("light")'}]},discover(new Map([[file,catalog]])))
  assert.equal(change.signal,'Shared file only')
  assert.deepEqual(change.steps,[])
  assert.deepEqual(change.journeys,[])
  assert.equal(change.related.length,3)
})

test('A filter that stops resetting a selection keeps the action, with no invented destination',()=>{
  const next=afterReset('')
  assertSingleRevision(next)
  assert.equal(before.steps[editPath.focus].outcome.reset,'clear')
  const t=next.steps[editPath.focus]
  assert.equal(t.outcome.reset,'unknown')
  assert.match(t.reading,/No explicit reset/)
  assert.doesNotMatch(t.scenario,/undefined/)
  assert.ok(next.journeys.every(j=>!j.name.includes('Order')))
})

test('Different runtime guards change one outcome, including in callbacks and early returns',()=>{
  const cases=[
    'if(e.target.value>12)setSelection(null)',
    'e.target.value>12&&clearSelection()',
    'setSelection(e.target.value>12?null:selection)',
    'if(e.target.value<=12)return;clearSelection()',
    'e.target.value>12?clearSelection():keep()'
  ]
  for(const snippet of cases){
    const next=afterReset(snippet)
    assertSingleRevision(next)
    const t=next.steps[editPath.focus]
    assert.equal(t.outcome.reset,'conditional',snippet)
    assert.match(t.reading,/runtime condition/)
    assert.doesNotMatch(JSON.stringify(next),/e\.target\.value/)
  }
  const first=afterReset(cases[0]),second=afterReset(cases[0].replace('12','24'))
  assert.deepEqual(difference(first,second).revised,[editPath.id])
  const spaced=afterReset(cases[0].replace('>12',' > 12'))
  assert.deepEqual(difference(first,spaced).revised,[])
  assert.equal(afterReset('if(false)setSelection(null)').steps[editPath.focus].outcome.reset,'unknown')
  assert.equal(afterReset('if(true)setSelection(null)').steps[editPath.focus].outcome.reset,'clear')
})

test('An export handler rename preserves the action and the generated file state',()=>{
  const module=`export default function Catalog(){
    const [view,setView]=useState('titles')
    const tabs=[['summary','Summary'],['titles','Titles']]
    function exportBooks(){link.download='books.csv'}
    return <main><Tabs onChange={setView} />
      {view==='summary'&&<section><button onClick={exportBooks}>Export books</button></section>}
    </main>
  }`
  const first=capture(scan(module)),next=capture(scan(module.replaceAll('exportBooks','makeFile')))
  const d=difference(first,next)
  for(const k of ['added','removed','newActions','newStates','revised'])assert.deepEqual(d[k],[],k)
})

// Reconstruct a small v2 record from its original key scheme. This catches
// mistakes in v3 compatibility keys without shipping an archive or source.
function legacy(){
  const f=structuredClone(before)
  const key=(...parts)=>digest(JSON.stringify(parts))
  const handlers={reveal:'openBook',return:'clearSelection',edit:'setLimit'}
  const ids=new Map(),journeys=new Map()
  for(const t of Object.values(f.steps)){
    ids.set(t.id,'a-'+key(t.from,t.to,t.kind,handlers[t.kind],''))
    delete t.outcome
    delete t.legacyId
    delete t.support
  }
  for(const j of f.journeys){
    j.focus=ids.get(j.focus)
    j.path=j.path.map(k=>ids.get(k))
    const id='j-'+key('/',j.path)
    journeys.set(j.id,id)
    j.id=id
    delete j.legacyId
  }
  f.steps=Object.fromEntries(Object.values(f.steps).map(t=>{
    t.id=ids.get(t.id)
    t.journeys=t.journeys.map(k=>journeys.get(k))
    return [t.id,t]
  }))
  f.report.version=2
  f.report.snapshot=digest('old record')
  return f
}
test('Archived v2 records play under current IDs without rewriting or duplicating scans',()=>{
  const record=legacy(),copy=structuredClone(record)
  validate(record)
  assert.equal(timeline(scan(),[record]),null)
  const frames=timeline(scan(catalog,'bbbbbbb'),[record,before]).frames
  assert.equal(frames.length,2)
  assert.equal(frames[0].report.version,3)
  const playback=timeline(scan(catalog,'bbbbbbb'),[record]).frames
  validate(playback[0])
  assert.equal(playback[0].report.version,2)
  assert.deepEqual(playback[1].delta.added,[])
  assert.deepEqual(playback[1].delta.removed,[])
  assert.deepEqual(playback[1].delta.newActions,[])
  assert.ok(playback[1].delta.inferenceChanged)
  assert.deepEqual(record,copy)
})
