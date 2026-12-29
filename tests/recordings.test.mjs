import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdtempSync,rmSync,symlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {publicBook} from '../examples/history/build.mjs'
import {buildEditions} from '../src/editions.mjs'
import {attachRecordings,inventory} from '../src/recordings.mjs'
import {gitTree,repositoryBook,staticRenderer} from '../src/record-ui.mjs'
import {editionAt} from '../web/editions.js'
import {programModel} from '../web/programs.js'
import {captureSource,screenHistory,matchScreen} from '../web/screen-model.js'

const read=file=>readFileSync(new URL('../examples/history/screens/'+file,import.meta.url))
const manifest=JSON.parse(read('index.json'))
const {book,assets}=attachRecordings(publicBook(),manifest,read)
const at=i=>editionAt(book,i,programModel())
const page=(i,route)=>at(i).overview.surfaces.find(s=>s.url===route)

test('six real routes at every sampled Dub revision, with independent phone and desktop captures',()=>{
  assert.equal(book.frames.length,18)
  assert.equal(manifest.records.length,108)
  assert.ok(assets.size<216)
  for(const [i,f] of book.frames.entries()){
    const screens=at(i).overview.surfaces.filter(s=>s.capture)
    assert.equal(screens.length,6)
    for(const {capture:c,url,file} of screens){
      assert.equal(c.head,f.head)
      assert.equal(c.route,url)
      assert.equal(c.file,file)
      assert.equal(c.kind,'component')
      assert.ok(c.fixture&&assets.has(c.desktop)&&assets.has(c.phone))
    }
  }
  assert.equal(page(17,'/[slug]/links/tags').capture,undefined)
})

test('no stale, cross-project, malformed or corrupted image can enter an export',()=>{
  const row=manifest.records[0]
  const bad=(override={},bytes=read)=>attachRecordings(publicBook(),{...manifest,records:[{...row,...override}]},bytes)
  for(const field of ['head','file','route','blob','desktop','fixture','kind'])assert.throws(()=>bad({[field]:'../bad'}))
  assert.throws(()=>bad({},()=>read(row.phone)),/bytes/)
  assert.throws(()=>attachRecordings(publicBook(),{...manifest,project:'other'},read),/project/)
  assert.throws(()=>attachRecordings(publicBook(),{...manifest,records:[row,row]},read),/duplicate/)
  const altered=structuredClone(book)
  altered.frames[0].screens[0].head=book.frames[1].head
  const first=editionAt(altered,0,programModel())
  assert.ok(!first.overview.surfaces.find(v=>v.file===row.file).capture)
  assert.equal(captureSource({desktop:'https://example.org/screen.png'},'desktop'),'')
})

test('mark differences only between consecutive renders, even when the route blob never changed',()=>{
  const plan=page(0,'/onboarding/plan')
  assert.deepEqual([...screenHistory(book,plan,'desktop').ids],[1,2,4,11,13])
  assert.deepEqual([...screenHistory(book,plan,'phone').ids],[1,2,3,4,11,13])
  const folders=page(0,'/[slug]/links/folders')
  const shots=manifest.records.filter(r=>r.route===folders.url)
  assert.equal(new Set(shots.map(r=>r.blob)).size,1)
  assert.deepEqual([...screenHistory(book,folders,'desktop').ids],[3])
  const gap=structuredClone(book)
  gap.frames[3].screens=[]
  const history=screenHistory(gap,folders,'phone')
  assert.equal(history.shots[3],'')
  assert.equal(history.ids.size,0)
  assert.equal(history.labels[3],'No capture')
  assert.equal(screenHistory(book,{url:'/unknown'},'desktop'),null)
})

test('a renamed file can keep a screen anchored in the same workflow without crossing into another one',()=>{
  const before={page:page(12,'/register'),goals:['signup']}
  const after={page:page(13,'/register'),goals:['signup']}
  assert.notEqual(before.page.file,after.page.file)
  assert.equal(matchScreen([after],before),after)
  assert.equal(matchScreen([before],after),before)
  assert.equal(matchScreen([{...after,goals:['login']}],before),null)
  assert.equal(matchScreen([after,{...after,page:{...after.page,file:'other'}}],before),null)
  assert.equal(matchScreen([],after),null)
  const trial={page:page(9,'/onboarding/plan'),goals:['trial']}
  const upgrade={page:page(0,'/onboarding/plan'),goals:['upgrade']}
  assert.equal(matchScreen([upgrade],trial),upgrade)
  assert.equal(matchScreen([upgrade,trial],{...upgrade,preferredGoal:'trial'}),trial)
  assert.deepEqual([...screenHistory(book,after.page,'desktop').ids],[3,9])
})

test('local recording reads committed blobs including CSS-only changes and never reaches the network',async t=>{
  const root=mkdtempSync(join(tmpdir(),'aviator-record-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const git=(...args)=>execFileSync('git',['-C',root,...args])
  git('init','-q')
  const commit=label=>{
    git('add','--all')
    git('-c','user.name=Example','-c','user.email=e@example.com','commit','-qm',label)
  }
  writeFileSync(join(root,'index.html'),'<h1>Booking</h1>')
  writeFileSync(join(root,'style.css'),'body{color:navy}')
  symlinkSync('index.html',join(root,'untracked-link.html'))
  commit('Start booking')
  writeFileSync(join(root,'style.css'),'body{color:teal}')
  commit('Change the color')
  rmSync(join(root,'index.html'))
  commit('Withdraw booking')
  writeFileSync(join(root,'index.html'),'<h1>Book</h1>')
  commit('Restore booking')
  writeFileSync(join(root,'style.css'),'body{color:pink}')
  const b=repositoryBook(root,4)
  buildEditions(b)
  const pages=inventory(b).map(v=>v.pages)
  assert.deepEqual(pages.map(p=>p.length),[1,1,0,1])
  assert.equal(pages[0][0].blob,pages[1][0].blob)
  for(const [i,tone] of ['navy','teal'].entries()){
    const snapshot=gitTree(root,b.frames[i].head)
    assert.equal(snapshot.tree.has('untracked-link.html'),false)
    const render=staticRenderer(snapshot)
    const request=(path,method='GET')=>render.request({
      request:()=>({url:()=>path,method:()=>method,isNavigationRequest:()=>false}),
      fulfill:({body})=>body.toString(),abort:()=>false
    },pages[i][0])
    assert.equal(await request('https://aviator.invalid/style.css'),'body{color:'+tone+'}')
    assert.equal(await request('https://cdn.example.org/style.css'),false)
    assert.equal(await request('https://aviator.invalid/style.css','POST'),false)
    assert.equal(await request('https://aviator.invalid/untracked-link.html'),false)
    assert.equal(await request('https://aviator.invalid/missing.css'),false)
  }
})
