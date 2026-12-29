import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,mkdirSync,rmSync,existsSync,symlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {execFileSync} from 'node:child_process'
import {PNG} from 'pngjs'
import {routePlan} from '../src/route-plan.mjs'
import {starts,targetFor,missingPaint} from '../src/observe.mjs'
import {applications,materializeApp,runtimeOptions} from '../src/app-runtime.mjs'
import {assemble,checkImage,explore,paintNoise} from '../src/explore.mjs'
import {watchView} from '../src/watch-view.mjs'
import {screenHistory} from '../web/screen-model.js'

function files(t,tree){
  const dir=mkdtempSync(join(tmpdir(),'explore-test-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  for(const [file,text] of Object.entries(tree)){
    mkdirSync(dirname(join(dir,file)),{recursive:true})
    writeFileSync(join(dir,file),text)
  }
  return dir
}
test('static route inspection resolves imports, a nested index, relative children and lazy components without evaluating code',t=>{
  const root=files(t,{
    'src/paths.ts':"export const urls={main:{path:'/library'},item:{path:':book'}} as const",
    'src/config.tsx':"import {urls} from './paths';import Shelf from './Shelf';throw Error('do not run');export const routes=[{path:urls.main.path,element:<RequireAuth/>,children:[{index:true,element:<Shelf/>},{path:urls.item.path,lazy:()=>import('./Volume')}]},{path:'*',element:<Missing/>}]",
    'src/Shelf.tsx':'export default 1','src/Volume.tsx':'export default 2',
    'src/testing.spec.tsx':"export const fake={path:'/bad',element:<Other/>}"
  })
  const {routes}=routePlan(root,'vite')
  assert.deepEqual(routes.map(r=>[r.route,r.file,r.guarded]),[
    ['/library','src/Shelf.tsx',true],['/library/:book','src/Volume.tsx',true],['*','src/config.tsx',false]])
  const urls=starts(root,routes)
  assert.ok(urls.has('/library'))
  assert.ok(!urls.has('/library/:book'))
  assert.equal(targetFor(routes,'/library/6').file,'src/Volume.tsx')
  assert.equal(targetFor(routes,'/elsewhere'),undefined)
})
test('Next group paths and production URLs prefer a literal child over a catch-all',t=>{
  const root=files(t,{'app/(site)/shelf/[...path]/page.tsx':'','app/(site)/shelf/page/[n]/page.tsx':'','app/not-found.tsx':'','app/api/items/route.ts':'',
    '.next/prerender-manifest.json':JSON.stringify({routes:{'/shelf/2025/post':{},'/shelf/page/2':{},'/api/items':{}}})})
  const {routes}=routePlan(root,'next')
  const urls=starts(root,routes)
  assert.equal(urls.get('/shelf/page/2').route,'/shelf/page/[n]')
  assert.equal(urls.get('/shelf/2025/post').route,'/shelf/[...path]')
  assert.ok(!urls.has('/api/items'))
})
test('explore opt-in and committed tree exclude working edits, credentials, links and tool configuration',async t=>{
  const dir=files(t,{'apps/a/package.json':'{"dependencies":{"vite":"1"}}','apps/a/index.html':'hello','apps/a/.env':'SECRET=1','apps/a/.npmrc':'registry=unused','apps/a/.env.example':'VITE_APP_MOCK_ENABLED=true\nVITE_API_URL=https://outside.invalid\nUNRELATED=not-used','apps/a/public/mockServiceWorker.js':''})
  const git=(...args)=>execFileSync('git',['-C',dir,...args],{encoding:'utf8'}).trim()
  git('init','-q')
  symlinkSync('index.html',join(dir,'apps/a/linked.html'))
  git('add','.')
  git('-c','user.name=Sample','-c','user.email=sample@example.invalid','commit','-qm','start')
  writeFileSync(join(dir,'apps/a/dirty.txt'),'untracked')
  await assert.rejects(explore(dir,{},()=>{}),/trust/)
  const {apps,entries}=applications(dir,git('rev-parse','HEAD'))
  assert.equal(apps[0].dir,'apps/a')
  const work=materializeApp(dir,entries,apps[0].dir)
  t.after(()=>rmSync(work,{recursive:true,force:true}))
  for(const f of ['.npmrc','.env','dirty.txt','linked.html'])assert.ok(!existsSync(join(work,f)))
  assert.deepEqual(runtimeOptions(work),{env:{VITE_APP_MOCK_ENABLED:'true',VITE_API_URL:'/__aviator_local_api'},mocked:true})
})
test('blank image checks inspect rendered pixels, while corrupt and unsafe artifact paths fail',t=>{
  const image=new PNG({width:24,height:24})
  image.data.fill(255)
  const boxes=[[0,0,24,24]]
  assert.ok(missingPaint(PNG.sync.write(image),boxes))
  image.data[4*(2*24+2)]=0
  assert.ok(!missingPaint(PNG.sync.write(image),boxes))
  const name='a'.repeat(64)+'.png'
  const dir=files(t,{['screens/'+name]:PNG.sync.write(image)})
  assert.throws(()=>checkImage(dir,name),/Changed/)
  assert.throws(()=>checkImage(dir,'../'+name),/Invalid/)
})
test('a single frame works, imported edits change a variant, a gap cannot borrow a sibling image',()=>{
  const file='src/Panel.tsx',route='/item/:slug',blob='f'.repeat(40)
  const shot=x=>x.repeat(64)+'.png'
  function report(i){
    const head=String(i).repeat(40),time='2026-01-0'+i+'T00:00:00Z'
    const records=[{file,route,url:'/item/ice',mode:'desktop',image:shot('a')}]
    if(i!==3)records.push({file,route,url:'/item/ice',state:'Edit',mode:'desktop',image:shot(i===1?'b':'c')})
    return {head,time,headline:'checkpoint '+i,routes:[{route,file,blob}],session:false,records,evidence:i===2?{'src/Color.css':'e'.repeat(40)}:{},gaps:[]}
  }
  const initial=assemble([report(1)],'Library','library')
  assert.equal(initial.counts.routes,1)
  assert.equal(initial.editions.frames[0].goal,null)
  const p=assemble([1,2,3,4].map(report),'Library','library')
  const page=p.overview.surfaces[0]
  const state=page.capture.variants.find(v=>v.state==='Edit')
  assert.deepEqual([...screenHistory(p.editions,page,'desktop').ids],[])
  const history=screenHistory(p.editions,page,'desktop',state.key)
  assert.deepEqual([...history.ids],[1])
  assert.deepEqual(history.labels,['First capture','Screen changed','No capture','First capture after a gap'])
  assert.equal(screenHistory(p.editions,page,'phone',state.key),null)
  assert.deepEqual(p.editions.frames[1].pages,{})
  assert.ok(p.editions.frames[1].goal)
})
test('local watch serves only the current map, revision and named image files',async t=>{
  const dir=files(t,{'index.html':'<body>example</body>','history.json':'private'})
  const server=await watchView(dir)
  t.after(()=>server.close())
  server.update('d'.repeat(40))
  assert.equal(await (await fetch(server.url+'revision')).text(),'d'.repeat(40))
  assert.match(await (await fetch(server.url)).text(),/location\.replace/)
  assert.equal((await fetch(server.url+'history.json')).status,404)
  assert.equal((await fetch(server.url+'revision',{method:'POST'})).status,403)
})
test('a tiny low contrast raster difference is distinct from a structural or obvious visual edit',()=>{
  const png=new PNG({width:16,height:16})
  png.data.fill(255)
  const base=PNG.sync.write(png)
  png.data[0]=229
  assert.ok(paintNoise(base,PNG.sync.write(png)))
  png.data[0]=0
  assert.ok(!paintNoise(base,PNG.sync.write(png)))
  png.data.fill(243,0,40)
  assert.ok(paintNoise(base,PNG.sync.write(png)))
  png.data.fill(230)
  assert.ok(!paintNoise(base,PNG.sync.write(png)))
})
