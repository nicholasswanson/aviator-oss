import {test} from 'node:test'
import assert from 'node:assert/strict'
import {productGraph,orbit,zoomAt} from '../web/atlas.js'
import {returnModel} from '../web/return.js'

const goals=['choose','verify','order','collect']
const areas=goals.map(id=>({id,name:id,pages:[{name:id}],files:['flow.js']}))
const journey=(id,...steps)=>({id,name:id,stages:steps.map(goal=>({label:goal,goal}))})
const project={
  head:'top',
  reading:{
    journeys:[journey('delivery','choose','verify','order'),journey('pickup','verify','collect')],
    impact:[{refs:['a'],goal:'collect',journey:'pickup',summary:'Choose a pickup time.'}]
  },
  period:{source:'snapshot',utcOffset:-480,asOf:'2026-12-27T04:30:00Z',since:'2026-12-19T08:00:00Z',
    records:[{head:'a',time:'2026-12-23T07:59:59.999Z'},{head:'b',support:true,time:'2026-12-23T08:00:00Z'}]}
}
const task=(goal,status)=>({id:goal,name:goal,scope:[goal],objective:goal,
  tasks:[{id:goal,status,question:'Hold stock?',run:{base:'top',files:['flow.js']}}]})
const plan={programs:[task('verify','review'),task('order','running')]}
const graph=(opts={},w=plan)=>productGraph(returnModel(project,w,areas,opts),areas,'Store')

test('Changes and current work land separately. Shared review spans both journeys.',()=>{
  const g=graph()
  assert.deepEqual(g.groups.map(j=>j.id),['delivery','pickup'])
  assert.deepEqual(g.connections,[{from:{g:0,index:1},to:{g:1,index:0}}])
  assert.deepEqual(g.signals.map(s=>s.targets),[
    [{g:1,index:1}], [{g:0,index:2}], [{g:0,index:1},{g:1,index:0}]])
  assert.equal(g.groups[0].stages[1].screens,1)
  assert.equal(project.reading.journeys[0].stages[1].signals,undefined)
  assert.match(g.signals[0].label,/release unverified/)
  assert.equal(g.signals[2].task,'verify')
})

test('A journey-specific suggestion never spreads to a different journey with the same workflow',()=>{
  const p=structuredClone(project)
  p.reading.decisions=[{goal:'verify',file:'flow.js',journey:'pickup',question:'Who verifies pickup?',reason:'Test the handoff.'}]
  const r=returnModel(p,{programs:[]},areas)
  const {signals}=productGraph(r,areas,'Store')
  assert.deepEqual(signals[2].targets,[{g:1,index:0}])
  assert.equal(signals[2].label,'Worth checking')
  assert.equal(signals[1].targets.length,0)
  assert.equal(signals[1].group,-1)
})

test('Focusing on a journey hides unrelated changes and preserves shared work',()=>{
  const g=graph({focus:'delivery'})
  assert.equal(g.groups.length,1)
  assert.deepEqual(g.connections,[])
  assert.deepEqual(g.signals.map(s=>s.targets),[[],[{g:0,index:2}],[{g:0,index:1}]])
  assert.equal(g.signals[2].task,'verify')
  assert.deepEqual(graph({}, {programs:[]}).groups.map(j=>j.id),g.groups.map(j=>j.id).concat('pickup'))
})

test('Unmapped projects retain navigable leads without fabricating a journey or links',()=>{
  for(const list of [areas,[]]){
    const r=returnModel({},{programs:[]},list)
    const g=productGraph(r,list,'Store')
    assert.ok(g.groups[0].unmapped)
    assert.equal(g.groups[0].stages.length,list.length)
    assert.ok(g.signals.every(s=>s.targets.length===0))
    assert.deepEqual(g.connections,[])
  }
})

test('Historical changes stop at calendar midnight in the snapshot, current work stays current',()=>{
  const read=daysBack=>returnModel(project,plan,areas,{daysBack})
  const before=read(5),same=read(4),now=read(0)
  assert.deepEqual(before.changes,[])
  assert.deepEqual(before.older,[])
  assert.equal(same.changes.length,1)
  assert.equal(same.range,'Dec 20 – Dec 22')
  assert.equal(same.records.length,1)
  assert.equal(now.records.length,2)
  assert.deepEqual(before.rows.slice(1),now.rows.slice(1))
  assert.equal(before.end,now.end)
  assert.equal(read(28).range,'Dec 20 – Dec 20')
  assert.equal(returnModel(project,plan,areas,{after:same.through,daysBack:5}).through,now.end)
})

test('Repeated layout preserves left-to-right order and shared coordinates for the inverted arc',()=>{
  const center={x:210,y:120},size={x:133,y:70}
  for(let count=0;count<=10;count++){
    const a=orbit(count,center,size),b=orbit(count,center,size,true)
    assert.deepEqual(a,orbit(count,center,size))
    for(const [i,v] of a.entries()){
      assert.equal(v.x,b[i].x)
      assert.ok(i===0||v.x>a[i-1].x)
      assert.ok(Math.abs(v.y+b[i].y-center.y*2)<1e-8)
    }
  }
})

test('Wheel, pinch and fit geometry keep a moving focus point anchored at both zoom limits',()=>{
  const camera={x:-20,y:13,z:1.4}
  for(const z of [.001,.55,1.4,3,10]){
    const out=zoomAt(camera,173,151,z,16,-2)
    assert.ok(out.z>=.15&&out.z<=3.6)
    assert.ok(Math.abs((173-camera.x)/camera.z-(189-out.x)/out.z)<1e-7)
    assert.ok(Math.abs((151-camera.y)/camera.z-(149-out.y)/out.z)<1e-7)
  }
})
