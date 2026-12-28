import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bundledScreen,exampleScreen,screenURL,surfaceNode,screenGeometry,screenKey} from '../web/screen-model.js'
import {zoomAt,zoomDelta,zoomFrame} from '../web/atlas.js'
import {placeDepth,visibleEvents} from '../web/depth.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' ≠ '+b)
const pin=(before,after,x,y,dx=0,dy=0)=>{
  near((x-before.x)/before.z,(x+dx-after.x)/after.z)
  near((y-before.y)/before.z,(y+dy-after.y)/after.z)
}

test('free zoom preserves any pivot on every frame through all levels and reversals',()=>{
  let cam={x:550,y:350,z:.85}
  const motion={tau:18,velocity:0}
  for(const [x,y,target] of [[173,144,175],[91,48,26],[899,713,.48],[454,321,2.2]]){
    Object.assign(motion,{x,y,target})
    for(let i=0;i<100;i++){
      const next=zoomFrame(cam,motion,[7,14,23,8][i%4],.48,175)
      pin(cam,next.camera,x,y)
      assert.ok(Math.abs(next.camera.z-target)<=Math.abs(cam.z-target))
      cam=next.camera
      motion.velocity=next.velocity
      if(next.done)break
    }
    near(cam.z,target)
  }
  const moving=zoomAt(cam,64,714,2e3,12,-98,.48,175)
  pin(cam,moving,64,714,12,-98)
  near(moving.z,175)
})

test('a moving wheel pivot, interrupted easing and subpixel deltas need no path selection',()=>{
  assert.ok(zoomDelta(-.15)>0)
  assert.equal(zoomDelta(-2,1),-zoomDelta(2,1))
  assert.ok(zoomDelta(-2,0,true)>zoomDelta(-2))
  assert.ok(zoomDelta(-1600)<=.32)
  const start={z:1,x:10,y:-3}
  const motion={target:2,x:100,y:200,tau:17,velocity:0}
  const first=zoomFrame(start,motion,8,.48,300)
  const second=zoomFrame(first.camera,{...motion,velocity:first.velocity},8,.48,300)
  near(second.camera.z,zoomFrame(start,motion,16,.48,300).camera.z)
  const reverse=zoomFrame(second.camera,{...motion,x:301,y:142,target:.6,velocity:second.velocity},8,.48,300)
  pin(second.camera,reverse.camera,301,142)
  assert.ok(reverse.camera.z<second.camera.z)
})

test('interface points track the map beyond full scale, including an off-center file pair',()=>{
  for(const [w,h] of [[320,516],[375,615],[1280,762]]){
    const at=(z,tx,ty)=>screenGeometry({sx:120*z+tx,sy:106*z+ty,children:[{sx:244*z+tx}]},z,w,h)
    const org=at(1,0,0)
    const x=org.left+org.w*.27,y=org.top+org.h*.48
    for(const ratio of [.37,.83,1,1.52,2.45]){
      const next=zoomAt({x:0,y:0,z:1},x,y,ratio)
      const rect=at(ratio,next.x,next.y)
      near(rect.left+rect.w*.27*rect.scale,x)
      near(rect.top+rect.h*.48*rect.scale,y)
    }
  }
})

test('supporting files stay above the screen, separate from files attached to a revision',()=>{
  const hub={level:0,children:[],hub:true},flow={level:1,children:[]}
  const screen={level:2,page:{id:'home'},children:[]}
  hub.children.push(flow)
  flow.children.push(screen)
  for(let i=0;i<5;i++)screen.children.push({level:3,parent:screen,children:[]})
  placeDepth({hub,nodes:[hub,flow,screen,...screen.children]},1280,690)
  for(const file of screen.children){
    assert.ok(file.y<=screen.y)
    assert.equal(surfaceNode(file),screen)
  }
  assert.equal(surfaceNode(screen),screen)
  assert.equal(surfaceNode({parent:{change:{}}}),null)
  assert.equal(surfaceNode({parent:flow}),null)
  const one={id:'demo',head:'rev1'}
  assert.notEqual(screenKey(one,screen.page),screenKey({...one,head:'rev2'},screen.page))
  assert.notEqual(screenKey(one,screen.page),screenKey(one,{id:'other'}))
})

test('operator supplied preview must be concrete, independently hosted and free of URL credentials',()=>{
  const origin='https://map.example'
  for(const unsafe of ['','/folder','ftp://app.test/x','data:text/html,x','javascript:alert(1)',
    origin+'/plan','https://user:secret@app.example','https://app.example/[slug]/x',
    'https://app.example/%5Bid%5D','http://app.example','https://app.example/:id',
    'https://app.example/{workspace}','https://app.example/bad%']){
    assert.equal(screenURL(unsafe,origin),null,unsafe)
  }
  for(const url of ['https://app.example/north/folders','http://localhost:3000/folders','http://127.0.0.1:6002/a?q=b']){
    assert.equal(screenURL(url,origin).href,url)
  }
})

test('bundled apps and illustrations require an exact product and route match',()=>{
  const coast={id:'coast',preview:'./coast/'}
  assert.equal(bundledScreen(coast,{url:'/round.html'}),'./coast/round.html')
  for(const url of ['/../index.html','/other.html','//remote.test/','/round.html#evil']){
    assert.equal(bundledScreen(coast,{url}),'')
  }
  assert.equal(bundledScreen({...coast,id:'other'},{url:'/'}),'')
  assert.equal(bundledScreen({...coast,preview:'https://app.example'},{url:'/'}),'')
  const repo='dubinc/dub.link',folders='/[slug]/links/folders'
  assert.equal(exampleScreen(repo,folders),'folders')
  assert.equal(exampleScreen(repo,folders+'/[folderId]/members'),'folder-members')
  assert.equal(exampleScreen(repo,folders+'/other'),'')
  assert.equal(exampleScreen('demo/another',folders),'')
})

test('a visible interface keeps the timeline scoped even after its node pans above the viewport',()=>{
  const screen={level:2,children:[],sx:290,sy:-120,events:[{index:4}],board:{top:-10}}
  const read=()=>[...visibleEvents([screen],3,350,420).ids]
  assert.deepEqual(read(),[4])
  screen.board=null
  assert.deepEqual(read(),[])
})
