import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,symlinkSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import vm from 'node:vm'
import {run,analyze,validate,json} from '../src/model.mjs'
import {readSources,git,indexSources,draft} from '../src/source.mjs'
import {analyzeChange,parseDiff,revisionChange} from '../src/history.mjs'

const home=fileURLToPath(new URL('../',import.meta.url))
const profile=()=>json(path.join(home,'examples/catalog.json'))
const fixture=()=>readSources(path.join(home,'examples/catalog')).files
const temporary=t=>{
  const root=mkdtempSync(path.join(tmpdir(),'aviator-'))
  t.after(()=>rmSync(root,{force:true,recursive:true}))
  return root
}
test('A page is a source lead, not a verified outcome',()=>{
  const files=fixture(),index=indexSources(files)
  assert.deepEqual(index.imports['app/page.jsx'],['app/book.jsx'])
  const result=draft(index,files)
  assert.equal(result.generated,true)
  assert.ok(result.journeys.length>=3)
  assert.ok(Object.values(result.steps).every(t=>t.to===null))
  assert.ok(Object.values(result.steps).some(t=>t.refs[0].file==='app/book.jsx'))
})
test('App Router links resolve through groups and @/ imports',()=>{
  const files=new Map([
    ['src/app/(public)/page.tsx',"import Panel from '@/Panel'"],
    ['src/Panel.tsx','<Link href="/on-sale?tab=1">See sale</Link>'],
    ['src/app/(shop)/on-sale/page.tsx','<main/>'],
    ['pages/api/reset.ts',''],
    ['tests/page.tsx','<a href="/ignore"/>']
  ])
  const index=indexSources(files)
  assert.deepEqual(index.routes.map(p=>p.url),['/','/on-sale'])
  const model=analyze({files})
  const route=Object.values(model.steps).find(s=>s.name==='/on-sale?tab=1')
  assert.equal(model.states[route.to],'On sale')
})
test('A curated journey must be continuous and reference existing steps',()=>{
  for(const [path,re] of [[['open','search'],/Disconnected/],[['gone'],/Missing/]]){
    const p=profile()
    p.journeys[0]={id:'j',name:'J',path}
    assert.throws(()=>validate(p),re)
  }
  const p=profile()
  p.journeys[0].focus='miss'
  assert.throws(()=>validate(p),/Focus/)
})
test('Stable identities survive a move, and ambiguous source remains unresolved',()=>{
  const files=fixture()
  const source=files.get('app/book.jsx')
  files.delete('app/book.jsx')
  files.set('library/card.jsx',source)
  const scan=()=>analyze({files,profile:profile()})
  assert.equal(scan().steps.open.refs[1].matched,'moved')
  assert.equal(scan().steps.open.needsCheck,true)
  files.set('library/copy.jsx',source)
  assert.equal(scan().steps.open.refs[1].matched,'missing')
  assert.equal(scan().steps.open.id,'open')
})
test('Observations stay visible when edits or revision changes invalidate them',()=>{
  const spec={observations:[{step:'back',revision:'abc',result:'Back works'}]}
  const scan=(head,dirty=[])=>analyze({files:fixture(),profile:profile(),spec,head,dirty}).steps.back
  assert.ok(scan('abc').evidence[0].current)
  assert.equal(scan('def').evidence[0].current,false)
  assert.equal(scan('def').evidence[0].result,'Back works')
  assert.equal(scan('abc',['app/page.jsx']).needsCheck,true)
  assert.equal(scan('abc',['app/page.jsx']).evidence[0].current,false)
})
test('No symlinks, oversized inputs, dependency trees, dotfiles or environment files',t=>{
  const root=temporary(t)
  for(const rel of ['app/page.jsx','node_modules/a.js','.hidden.js','.env','sample.min.js','large.js']){
    mkdirSync(path.dirname(path.join(root,rel)),{recursive:true})
    writeFileSync(path.join(root,rel),rel==='large.js'?'x'.repeat(600001):'ok')
  }
  symlinkSync('app/page.jsx',path.join(root,'other.jsx'))
  const {files,skipped}=readSources(root)
  assert.deepEqual([...files.keys()],['app/page.jsx'])
  assert.deepEqual(skipped,['large.js'])
})
test('Patch signals separate test edits, styling, navigation, data logic and interactions',()=>{
  const samples=[
    ['tests/page.mjs','+setSelection(book)','Checks'],
    ['app/page.jsx','-<button className="old" onClick={close}>\n+<button className="new" onClick={close}>','Presentation'],
    ['app/page.jsx','+history.pushState({}, "", "/books")','Navigation'],
    ['lib/books.ts','+titles.filter(isOpen)','Data rules'],
    ['app/page.jsx','+setSelection(book)','Interaction']
  ]
  for(const [file,patch,primary] of samples){
    const r=analyzeChange({files:[{file,patch}]},profile())
    assert.equal(r.primary,primary)
    if(primary==='Interaction'){
      assert.deepEqual(r.steps,['open'])
      assert.ok(r.related.includes('back'))
      assert.equal(r.signal,'Changed anchor')
    }
    if(primary==='Presentation')assert.equal(r.signal,'Shared file only')
    assert.ok(!JSON.stringify(r).includes('setSelection'))
  }
})
test('Git history and uncommitted edits are distinct and read-only',t=>{
  const root=temporary(t)
  const g=(...args)=>git(root,...args)
  g('init','-b','main')
  const commit=()=>{g('add','app');g('-c','user.name=Test','-c','user.email=test@example.com','commit','-m','Sample')}
  mkdirSync(path.join(root,'app'))
  const put=text=>writeFileSync(path.join(root,'app/page.jsx'),text)
  put('<main/>');commit()
  const first=g('rev-parse','HEAD')
  put('<button onClick={open}>Open</button>');commit()
  const second=g('rev-parse','HEAD')
  put('<button onClick={open}>Read</button>')
  const before=g('status','--porcelain')
  const result=run({root})
  assert.equal(result.head,second)
  assert.equal(result.changes[0].working,true)
  assert.equal(result.changes[1].head,second)
  assert.equal(result.changes[1].base,first)
  assert.equal(g('status','--porcelain'),before)
  assert.throws(()=>revisionChange(root,first),/parent/)
  assert.throws(()=>revisionChange(root,'--help'),/commit ID/)
  assert.deepEqual(parseDiff('diff --git a/old b/old\n--- a/old\n+++ /dev/null\n-old')[0].file,'old')
})
test('Static export is self-contained, inert for source markup and parses without a build step',t=>{
  const dir=temporary(t),out=path.join(dir,'map.html'),config=path.join(dir,'projects.json')
  const name='</script><script>unexpected()</script>/*SCRIPT*/'
  writeFileSync(config,JSON.stringify({projects:[{name,root:path.join(home,'examples/catalog')}]}))
  execFileSync(process.execPath,[path.join(home,'cli.mjs'),'export','-w',config,'-o',out],{stdio:'pipe'})
  const html=readFileSync(out,'utf8')
  assert.equal(html.match(/<script/g).length,2)
  assert.equal(html.includes('<script src='),false)
  const obj=JSON.parse(html.match(/type="application\/json">(.+?)<\/script>/s)[1])
  assert.equal(obj.projects[0].name,name)
  assert.equal(obj.live,false)
  new vm.Script(html.split('<script>')[1].split('</script>')[0])
})
test('One scan covers multiple roots and requires distinct project identities',t=>{
  const dir=temporary(t),roots=['first','second'].map(name=>path.join(dir,name))
  for(const root of roots){
    mkdirSync(path.join(root,'app'),{recursive:true})
    writeFileSync(path.join(root,'app/page.tsx'),'<main/>')
  }
  const scan=(...paths)=>JSON.parse(execFileSync(process.execPath,[path.join(home,'cli.mjs'),'scan',...paths],{stdio:'pipe'}))
  assert.equal(scan(...roots).projects.length,2)
  assert.throws(()=>scan(roots[0],roots[0]),/distinct project id/)
})

test('A committed source edit can invalidate an old reading even when the anchor survives',()=>{
  const p=profile(),files=fixture()
  const previous=analyze({files,profile:p})
  p.steps.open.refs[0].fingerprint=previous.steps.open.refs[0].fingerprint
  files.set('app/page.jsx',files.get('app/page.jsx')+'\n// new evidence')
  const now=analyze({files,profile:p})
  assert.equal(now.steps.open.refs[0].matched,'revised')
  assert.equal(now.steps.open.needsCheck,true)
})
