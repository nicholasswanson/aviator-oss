import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import {programModel} from '../web/programs.js'
import {areaGraph,areaLayout} from '../web/atlas.js'
import {returnModel} from '../web/return.js'
import {validateReading,periodSource} from '../src/period.mjs'
import {applyMap} from '../src/mapping.mjs'
import {json,run} from '../src/model.mjs'

const dir=fileURLToPath(new URL('../examples/',import.meta.url))
const model=programModel()
function example(){
  const spec=json(path.join(dir,'demo.json')).projects.find(x=>x.id==='florist')
  const p=run(spec,dir)
  p.period=periodSource(path.join(dir,spec.period),p)
  applyMap(path.join(dir,spec.root),p,path.join(dir,spec.proposal))
  const w=model.blank(),items=model.areas(p,w)
  const groups=model.productAreas(p,w)
  const read=(opts={})=>returnModel(p,w,items,opts)
  return {p,w,groups,items,read,graph:opts=>areaGraph(groups,items,read(opts))}
}

test('A workflow has one home even when two order types use it',()=>{
  const {graph,read}=example()
  const inventory=graph().find(a=>a.name==='Inventory')
  assert.equal(inventory.journeys.length,2)
  assert.equal(inventory.children.length,1)
  assert.equal(graph().flatMap(a=>a.children.filter(s=>s.goal==='choose-stems')).length,1)
  assert.deepEqual(graph().map(a=>a.states),[[false,true,false],[true,false,false],[false,false,true]])
  const scoped=read({productArea:inventory})
  assert.deepEqual(scoped.collections.map(x=>x.length),[0,0,1])
  assert.equal(scoped.rows[2].label,'Worth checking')
  assert.equal(scoped.attention.length,0)
  assert.ok(!scoped.rows[0].text.includes('ticket'))
  for(const j of inventory.journeys)assert.equal(read({focus:j.id}).collections[2].length,1)
})

test('Moving to an earlier day leaves product topology, current work and review unchanged',()=>{
  const {graph}=example()
  const from=graph({daysBack:6}),to=graph()
  assert.deepEqual(from.map(a=>a.states),[[false,true,false],[false,false,false],[false,false,true]])
  assert.deepEqual(from.map(a=>a.goals),to.map(a=>a.goals))
  assert.deepEqual(from.map(a=>a.journeys),to.map(a=>a.journeys))
})

test('No invented activity or stale evidence in neighboring areas',()=>{
  const {items,p,groups,read}=example()
  items.find(a=>a.id==='choose-stems').stale=true
  p.period.records.push({head:'extra',time:'2026-12-25T01:00:00Z',files:['unrelated.mjs']})
  assert.equal(read().unclassified.length,1)
  const pickup=read({productArea:groups[1]})
  assert.equal(pickup.unclassified.length,0)
  assert.equal(pickup.rows[2].text,'No outstanding review found.')
  assert.match(read({productArea:groups[2]}).rows[2].text,/Recheck/)
})

test('One area can stand alone without an invented journey',()=>{
  const {p,items}=example()
  const productAreas=[{id:'stock',name:'Stock',goals:['choose-stems']}]
  p.period=null
  const r=validateReading({productAreas},p,items)
  assert.deepEqual(r.productAreas,productAreas)
  assert.deepEqual(r.journeys,[])
  assert.equal(validateReading({},p,items),null)
  assert.throws(()=>validateReading({productAreas:[...productAreas,{id:'other',name:'Other',goals:['choose-stems']}]},p,items),/one product area/)
  assert.throws(()=>validateReading({productAreas:[{...productAreas[0],goals:['missing']}]},p,items),/Unknown workflow/)
  assert.throws(()=>model.validateAreas([{...productAreas[0],goals:[]}],items),/one workflow/)
})

test('Operator regrouping keeps saved scopes and preserves new or missing workflows',()=>{
  const {p,w,items}=example()
  const stock={id:'stock',name:'Supplies',goals:['choose-stems']}
  const a=model.change(p,w,{type:'program',name:'Count',scope:stock.goals,objective:'Improve counts',criteria:'No negative stock'},'plan',1)
  const b=model.change(p,a,{type:'organize',productAreas:[stock]},'local',2)
  assert.deepEqual(a.programs,b.programs)
  assert.equal(model.productAreas(p,b)[1].name,'Unassigned')
  assert.equal(model.productAreas(p,b)[1].goals.length,items.length-1)
  assert.deepEqual(model.portable(p,b).productAreas,[stock])
  assert.equal(model.productAreas(p,w)[0].name,'Delivery')
  p.overview.proposals=[]
  const c=model.change(p,w,{type:'organize',productAreas:[{id:'missing',name:'Orders',goals:[model.areas(p,w)[0].id]}]},'doc',3)
  p.overview.areas=[]
  assert.equal(model.areas(p,c)[0].kind,'unresolved')
})

test('Area positions fit compact and wide viewports and never depend on activity',()=>{
  for(const [width,height] of [[375,552],[1440,690]])for(let n=0;n<=30;n++){
    const pos=areaLayout(n,width,height)
    assert.equal(pos.points.length,n)
    assert.deepEqual(pos,areaLayout(n,width,height))
    for(const pt of pos.points){
      assert.ok(pt.x>0&&pt.x<pos.width&&pt.y>0&&pt.y<pos.height)
      assert.ok(Math.hypot(pt.x-pos.mid.x,pt.y-pos.mid.y)>65)
    }
  }
})
