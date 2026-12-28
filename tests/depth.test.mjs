import {test} from 'node:test'
import assert from 'node:assert/strict'
import {publicBook} from '../examples/history/build.mjs'
import {editionAt} from '../web/editions.js'
import {programModel} from '../web/programs.js'
import {returnModel} from '../web/return.js'
import {areaGraph} from '../web/atlas.js'
import {depthMap,changeIndex,journeySignals,visibleEvents,placeDepth} from '../web/depth.js'
import {buildEditions} from '../src/editions.mjs'

const M=programModel(),book=publicBook()
function scene(index=17,days=30){
  const p=editionAt(book,index,M),w=M.blank()
  const areas=M.areas(p,w),report=returnModel(p,w,areas)
  const groups=areaGraph(M.productAreas(p,w,areas),areas,report)
  const events=changeIndex(book,report,areas),through=Date.parse(book.frames[index].time)
  const start=days?Math.floor(through/86400000)*86400000-(days-1)*86400000:through
  const model=depthMap(groups,areas,events,report,{hub:book.hub,head:p.head,through,start})
  return {...model,groups,areas,events,report,node:key=>model.byKey.get(key)}
}

test('opening overview has only product areas and a real workspace hub',()=>{
  const s=scene()
  assert.equal(s.hub.label,'Workspace')
  assert.equal(s.nodes.filter(n=>n.level===0).length,7)
  assert.deepEqual(s.nodes.filter(n=>n.level===0&&n.state==='changed').map(n=>n.label),['Payouts','Billing'])
  assert.equal(s.nodes.some(n=>n.state==='active'),false)
  assert.deepEqual(s.node('w:cancel').recent.map(e=>e.index),[15,17])
  assert.equal(scene(17,0).node('a:payouts').state,'quiet')
  assert.equal(s.node('a:links').state,'quiet')
  assert.equal(s.node('w:filter').past.length,1)
  assert.ok(s.nodes.every(n=>['area','workflow','change','screen','file'].includes(n.kind)))
  for(const n of s.nodes.filter(n=>!n.children.length))assert.equal(n.kind,'file',n.label)
})

test('each sampled PR is linked to the reviewed evidence and file links keep their own revision',()=>{
  const s=scene()
  const flow=s.node('w:filter')
  const change=flow.children.find(n=>n.kind==='change')
  assert.equal(change.change.pull,3920)
  assert.equal(change.children.length,2)
  assert.ok(change.children.some(n=>n.file.endsWith('/use-link-filters.tsx')))
  assert.ok(change.children.every(n=>n.revision===book.frames[8].head))
  assert.ok(flow.children.filter(n=>n.page).every(n=>n.children.every(f=>f.revision===book.frames[17].head)))
  assert.equal(new Set(s.events.filter(e=>e.pull).map(e=>e.pull)).size,13)
  assert.ok(s.node('w:cancel').children.find(n=>n.change?.index===17).children[0].file.endsWith('billing/cancel/route.ts'))
  const invalid=publicBook()
  invalid.frames[0].pull='12?other'
  assert.throws(()=>buildEditions(invalid),/pull request/)
})

test('history can position future ticks without adding future nodes or journeys',()=>{
  const early=scene(3),late=scene()
  assert.ok(!early.node('w:trial'))
  assert.equal(early.node('w:filter').children.some(n=>n.change),false)
  assert.ok(early.nodes.every(n=>!n.change||n.change.index<=3))
  assert.equal(early.node('a:links').events[0].index,8)
  const first=placeDepth(early,1280,720)
  const second=placeDepth(late,1280,720)
  assert.deepEqual(first,second)
  for(const n of early.nodes.filter(n=>n.level===0)){
    const other=late.node(n.key)
    assert.deepEqual([n.x,n.y],[other.x,other.y])
  }
})

test('time strip follows view, down to one file and out to an empty viewport',()=>{
  const s=scene()
  const project=keys=>{
    for(const n of s.nodes){
      n.sx=keys.includes(n.key)?100:410
      n.sy=20
    }
  }
  const hits=(depth,route)=>[...visibleEvents(s.nodes,depth,390,690,route).ids].sort((a,b)=>a-b)
  project(['a:billing','a:payouts'])
  assert.deepEqual(hits(0),[2,4,5,6,7,9,13,15,16,17])
  project(['a:billing','w:cancel'])
  assert.deepEqual(hits(1),[15,17])
  project(['w:filter'])
  assert.deepEqual(hits(1),[8])
  assert.deepEqual(hits(1),hits(2))
  const leaf=s.node('w:filter').children.find(n=>n.change).children[0]
  project([leaf.key])
  assert.deepEqual(hits(3),[8])
  project([])
  assert.deepEqual(hits(3),[])
})

test('journey health uses shared workflows and keeps suggested questions separate from work',()=>{
  const {report,events}=scene()
  const journey=id=>journeySignals(report.routes.find(j=>j.id===id),report,events)
  assert.equal(journey('leave').checks.length,1)
  assert.equal(journey('leave').status,'Open question')
  assert.equal(journey('leave').work.length,0)
  assert.equal(journey('leave').recent[0].index,17)
  assert.equal(journey('resume').recent[0].index,17)
  assert.equal(journey('resume').checks.length,0)
  assert.equal(journey('measure').recent.some(e=>e.pull===3920),true)
  assert.equal(journey('join').recent.some(e=>e.pull===3920),true)
})

test('local file edits are distinct from releases and running work reaches exact files',()=>{
  const {groups,areas,report}=scene()
  const item=areas.find(a=>a.id==='signup'),file=item.files[0]
  const record={head:'a'.repeat(40),time:'2026-10-06T01:00:00Z',subject:'Adjust registration',files:[file]}
  const local={...report,changes:[],unclassified:[record],tasks:[{goals:['signup'],files:[file]}]}
  const events=changeIndex(null,local,areas)
  const m=depthMap(groups,areas,events,local,{head:record.head,through:Date.parse(record.time),start:0})
  assert.equal(events[0].state,'File edit')
  assert.equal(m.byKey.get('a:accounts').state,'active')
  assert.equal(m.byKey.get('w:login').state,'quiet')
  assert.ok(m.nodes.some(n=>n.file===file&&!n.change&&n.state==='active'))
  assert.equal(m.nodes.find(n=>n.change).state,'changed')
})
