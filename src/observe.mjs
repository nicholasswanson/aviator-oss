// Playwright exploration of a locally launched build. No remote navigation,
// hosted sign-in or production credentials. All form creation requires the
// disposable in-browser mock provider and never leaves this browser.
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {matchesPath} from './route-plan.mjs'
import {sizes} from './recordings.mjs'
import {PNG} from 'pngjs'
const hash=b=>createHash('sha256').update(b).digest('hex')
const normalize=s=>s.replace(/\/+$/,'')||'/'
const dynamic=s=>/[:*[]/.test(s)
const placeholder='/__aviator_unknown_route__'

export function targetFor(routes,url){
  const matches=routes.filter(r=>matchesPath(r.route,url))
  const specificity=r=>r.route.split('/').reduce((n,s)=>n+(s.includes('...')?0:dynamic(s)?1:3),0)
  return matches.sort((a,b)=>specificity(b)-specificity(a))[0]
}
export function starts(root,routes){
  const map=new Map()
  const add=url=>{
    const match=targetFor(routes,url)
    if(match)map.set(url,match)
  }
  for(const r of routes){
    if(!dynamic(r.route))add(r.route)
    if(r.route==='*')map.set(placeholder,r)
  }
  const manifest=join(root,'.next/prerender-manifest.json')
  if(existsSync(manifest))for(const url of Object.keys(JSON.parse(readFileSync(manifest)).routes)){
    if(url.startsWith('/_')||url.startsWith('/api/')||!/^\/[^/]/.test(url))continue
    add(normalize(url))
  }
  return new Map([...map].sort(([a],[b])=>Number(a.endsWith('/page/1'))-Number(b.endsWith('/page/1'))))
}
async function settle(tab,delay=180){
  await tab.waitForTimeout(delay)
  await tab.evaluate(async()=>{
    await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,2400))])
    for(const img of document.images)if(img.loading==='lazy')img.loading='eager'
    await Promise.race([Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))),new Promise(r=>setTimeout(r,2400))])
    for(const a of document.getAnimations())if(Number.isFinite(a.effect?.getComputedTiming().endTime))try{a.finish()}catch{}
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  })
}
async function context(browser,app,mode,storageState){
  const ctx=await browser.newContext({viewport:sizes[mode],locale:'en-US',timezoneId:'UTC',reducedMotion:'reduce',colorScheme:'light',storageState,serviceWorkers:app.mocked?'allow':'block'})
  await ctx.route('**/*',r=>{
    const req=r.request()
    if(new URL(req.url()).origin!==app.origin||!['GET','HEAD'].includes(req.method()))return r.abort()
    return r.continue()
  })
  await ctx.routeWebSocket?.('**/*',s=>s.close())
  ctx.setDefaultTimeout(4500)
  ctx.setDefaultNavigationTimeout(25000)
  return ctx
}
async function read(tab){
  return tab.evaluate(()=>{
    const trim=s=>s?.replace(/\s+/g,' ').trim().slice(0,92)||''
    const text=document.body.innerText.trim()
    const heading=trim(document.querySelector('main h1,h1,main h2,[role=heading],h2,h3,h4')?.innerText)
    const ui=[...document.querySelectorAll('[role=dialog],[role=menu],[role=listbox],[role=alertdialog],dialog[open],[data-state=open]')].filter(n=>n.getClientRects().length)
    const describe=ui.map(n=>trim(n.innerText)).filter(Boolean).at(-1)
    const links=[...document.querySelectorAll('a[href]')].filter(n=>n.origin===location.origin&&n.getClientRects().length)
    const broken=[...document.images].filter(i=>i.getClientRects().length&&i.src&&(!i.complete||!i.naturalWidth)).length
    const overflow=document.documentElement.scrollWidth>innerWidth+1
    const fixed=[...document.querySelectorAll('aside,[role=presentation],dialog,[role=dialog],[role=menu],nav')].some(e=>getComputedStyle(e).position==='fixed'&&e.getClientRects().length&&e.innerText)
    return {text,heading,overflow,fixed,title:trim(document.title),overlay:describe,broken,links:links.map(n=>n.pathname),height:document.documentElement.scrollHeight,
      signature:[text,ui.length,document.documentElement.className,...[...document.querySelectorAll('[aria-checked=true],[aria-selected=true],select')].map(n=>n.innerText+n.value)].join('|')}
  })
}
async function enter(tab,app,url,route){
  const status=await tab.goto(app.origin+url,{waitUntil:'domcontentloaded'})
  if(!status||!status.ok()&&!(status.status()===404&&route==='*'))throw Error('HTTP '+status?.status())
  await tab.waitForFunction(()=>{
    const t=document.body?.innerText.trim()||''
    return t.length>3&&!/^(?:loading|please wait)[….! ]*$/i.test(t)
  },null,{timeout:12000})
  if(app.mocked)await tab.waitForLoadState('networkidle',{timeout:8500})
  await settle(tab,app.mocked?690:280)
  if(!app.mocked)await tab.waitForLoadState('networkidle',{timeout:3500}).catch(()=>{})
  await settle(tab,160)
  if(normalize(new URL(tab.url()).pathname)!==url)throw Error('Redirected away from route')
  const state=await read(tab)
  if(!state.text||/^(?:Loading[…. ]*|Error|Something went wrong)$/i.test(state.text))throw Error('Empty or loading')
  if(route!=='*'&&!/\/404$/.test(route)&&/\b(page not found|404:|unexpected application error|application error:|something went wrong)\b/i.test(state.heading+' '+state.text.slice(0,80)))throw Error('Error page')
  if(route!=='*'&&!/login|sign.?in|register|sign.?up|auth/i.test(route)&&await tab.locator('input[type=password]:visible').count())throw Error('Sign-in wall')
  if(await tab.locator('canvas,svg[class*="chart"]').count())await settle(tab,2200)
  if(state.broken)throw Error('Incomplete images')
  return state
}
export function missingPaint(bytes,boxes){
  const {width,height,data}=PNG.sync.read(bytes)
  return boxes.some(([x,y,w,h])=>{
    let first
    for(let i=1;i<12;i++)for(let j=1;j<12;j++){
      const px=Math.floor(x+w*i/12),py=Math.floor(y+h*j/12)
      if(px>=width||py>=height)return true
      const color=data.readUInt32BE((py*width+px)*4)
      first??=color
      if(color!==first)return false
    }
    return true
  })
}
async function shot(tab,dir,meta,state){
  const {width,height}=tab.viewportSize()
  const h=meta.state&&(state.overlay||state.fixed||await tab.locator('[role=dialog]:visible,[role=menu]:visible').count())?height:Math.max(height,Math.min(30000,state.height))
  if(!meta.state&&await tab.locator('img').count()){
    await tab.evaluate(()=>scrollTo(0,0))
    await settle(tab,120)
  }
  // An image may decode correctly and still not paint in a full-page
  // screenshot. Check the actual pixels of large, non-uniform hero images.
  const boxes=await tab.evaluate(()=>{
    const boxes=[]
    for(const i of document.images){
      const r=i.getBoundingClientRect()
      if(r.width<200||r.height<120||r.top<0||r.top>=innerHeight||r.left<0||r.right>innerWidth+1||!i.naturalWidth)continue
      try{
        const canvas=document.createElement('canvas')
        canvas.width=canvas.height=12
        const ctx=canvas.getContext('2d')
        ctx.drawImage(i,0,0,12,12)
        const px=new Uint32Array(ctx.getImageData(0,0,12,12).data.buffer)
        if(new Set(px).size>32)boxes.push([r.left+scrollX,r.top+scrollY,r.width,r.height])
      }catch{}
    }
    return boxes
  })
  const viewport=h===height&&!!meta.state
  if(viewport)await tab.evaluate(()=>scrollTo(0,scrollY))
  const screenshot=()=>tab.screenshot({animations:'disabled',caret:'hide',type:'png',fullPage:!viewport,
    ...(!viewport&&state.height>h?{clip:{x:0,y:0,width,height:h}}:{}),timeout:18000})
  let bytes=await screenshot(),unstable=false
  if(!viewport&&await tab.locator('canvas,svg[class*="chart"],video').count()){
    // A JS-driven chart can still be animating after CSS motion has stopped.
    // Keep the final image, and explicitly flag it if the pixels don't settle.
    unstable=true
    for(let i=0;i<5;i++){
      await settle(tab,420)
      const next=await screenshot()
      if(bytes.equals(next)){unstable=false;break}
      bytes=next
    }
  }
  if(!viewport&&boxes.length){
    for(let i=0;missingPaint(bytes,boxes);i++){
      if(i===2)throw Error('Image did not paint')
      await tab.screenshot({type:'png'})
      await settle(tab,500)
      bytes=await screenshot()
    }
  }
  const image=hash(bytes)+'.png',dest=join(dir,image)
  if(!existsSync(dest))writeFileSync(dest,bytes,{flag:'wx'})
  return {...meta,image,...(unstable?{unstable}:{}),heading:state.heading,title:state.title,overlay:state.overlay,content:hash(state.text),height:h,cropped:state.height>h,overflow:state.overflow}
}
async function fillForm(scope){
  const fields=scope.locator('input:visible:not([type=checkbox]):not([type=radio]),textarea:visible')
  if(!await fields.count())return false
  for(const field of await fields.all()){
    const name=await field.evaluate(n=>[n.type,n.name,n.placeholder,n.labels?.[0]?.innerText].join(' '))
    const value=/email/i.test(name)?'casey@example.invalid':/password/i.test(name)?'LocalSample_28!':/first/i.test(name)?'Casey':/last/i.test(name)?'Lane':/team|company|organization/i.test(name)?'Studio':/body|textarea|description/i.test(name)?'Outline the goals for the upcoming release.':'Project kickoff'
    await field.fill(value)
  }
  return true
}
async function localAction(tab,scope){
  if(!await tab.evaluate(()=>!!navigator.serviceWorker.controller))return false
  if(!await fillForm(scope))return false
  const submits=scope.locator('button[type=submit]:visible,input[type=submit]:visible')
  const associated=submits.locator('xpath=self::*[@form]')
  const submit=await associated.count()?associated.first():submits.filter({hasNotText:/cancel|close|dismiss/i}).first()
  if(!await submit.count())return false
  await submit.click()
  await tab.waitForTimeout(420)
  await tab.waitForLoadState('networkidle',{timeout:8500})
  await tab.waitForTimeout(1450)
  return true
}
// Keep creation times of local samples reproducible. Timers still advance.
// Never alter authentication logic, cryptographic identifiers or app markup.
async function pageFor(ctx,app){
  const tab=await ctx.newPage()
  if(app.mocked)await tab.clock.setFixedTime(new Date('2025-01-01T12:00:00Z'))
  return tab
}
async function register(browser,app,routes){
  const entry=routes.find(r=>/\/(register|sign-?up)$/.test(r.route))
  if(!app.mocked||!entry)return
  const ctx=await context(browser,app,'desktop')
  try{
    const tab=await pageFor(ctx,app)
    await enter(tab,app,entry.route,entry.route)
    if(await localAction(tab,tab)){
      await tab.waitForURL(u=>normalize(u.pathname)!==entry.route,{timeout:8000})
      return await ctx.storageState()
    }
  }finally{await ctx.close()}
}
async function actions(tab,initial,app,meta){
  return tab.evaluate(({mocked,home})=>{
    const list=[]
    const controls=document.querySelectorAll('button,[role=button],[role=tab],[role=switch],input[type=checkbox],input[type=search],input[placeholder]')
    for(const [i,e] of [...controls].entries()){
      if(!e.getClientRects().length||e.disabled||e.closest('a')||e.matches('[type=submit]'))continue
      if(!home&&e.closest('header,nav')&&!e.closest('main'))continue
      const text=(e.getAttribute('aria-label')||e.getAttribute('title')||e.innerText||e.labels?.[0]?.innerText||e.getAttribute('placeholder')||(e.getAttribute('role')==='switch'?e.parentElement.innerText:'')||'').replace(/\s+/g,' ').trim().slice(0,60)
      const search=e.matches('input[type=search],input[type=text],input:not([type])')&&/\b(search|filter)/i.test(text)
      if(e.matches('input')&&!search&&!(e.type==='checkbox'&&e.closest('table')))continue
      if(/^\d+$/.test(text))continue
      if(!text&&!['switch','checkbox'].includes(e.getAttribute('role'))&&e.type!=='checkbox'&&!e.hasAttribute('aria-haspopup'))continue
      if(/sorted (ascending|descending)/i.test(text))continue
      if(/^(load comments|load more|go to next|go to previous)$/i.test(text))continue
      if(/delete|remove|send|sign ?(in|out|up)|register|log ?(in|out)|logout|confirm|checkout|purchase|download|subscribe|follow|publish|share|connect|submit|save|cancel|pay now|^view |^go to page|^page \d/i.test(text))continue
      const key=text||(e.type==='checkbox'?(e.closest('thead')?'Select all rows':'Select row'):e.getAttribute('role'))||'Menu'
      if(!list.some(x=>x.key===key))list.push({key,i,search,priority:search||/filter|sort|search|theme|create|edit|menu|profile|join|switch|update|color/i.test(key)?0:1})
    }
    if(mocked&&document.querySelector('form input[type=password]'))list.push({key:'Required fields',i:-1,invalid:true,priority:0})
    return list.sort((a,b)=>a.priority-b.priority).slice(0,7)
  },{mocked:app.mocked,home:meta.url==='/'||meta.route.split('/').length===2&&!meta.route.includes('*')&&!!meta.guarded})
}
async function exploreStates(tab,initial,report,meta,app,dir,allowCreate,gaps){
  const controls=await actions(tab,initial,app,meta)
  for(const action of controls){
    const selector='button,[role=button],[role=tab],[role=switch],input[type=checkbox],input[type=search],input[placeholder]'
    const item=tab.locator(selector).nth(action.i)
    for(let attempt=0;attempt<2;attempt++){
      let submitted=false
      try{
        if(attempt)initial=await enter(tab,app,meta.url,meta.route)
        if(action.invalid)await tab.locator('form button[type=submit]').first().click({timeout:4000})
        else if(action.search)await item.fill('no-matches-628',{timeout:4000})
        else await item.click({timeout:4000})
        await settle(tab,app.mocked?1450:540)
        if(normalize(new URL(tab.url()).pathname)!==meta.url)return
        await tab.mouse.move(0,0)
        if(await tab.locator('[role=tooltip]:visible').count())await settle(tab,360)
        const current=await read(tab)
        if(await tab.locator('[role=tooltip]:visible').count())break
        if(current.broken||!current.text)throw Error('Incomplete state')
        if(current.signature===initial.signature){
          if(!attempt&&action.search)continue
          break
        }
        report.push(await shot(tab,dir,{...meta,state:action.key},current))
        if(allowCreate&&app.mocked&&/^create |^add |^new /i.test(action.key)){
          const modal=tab.locator('[role=dialog]:visible,dialog[open]').first()
          submitted=true
          if(await modal.count()&&await localAction(tab,modal)){
            await settle(tab,1200)
            return await read(tab)
          }
        }
        break
      }catch(e){
        if(/crashed|target closed/i.test(e.message))throw e
        if(attempt||submitted){
          gaps.push({...meta,phase:'states',state:action.key,reason:e.message.split('\n')[0].slice(0,104)})
          break
        }
      }finally{
        if(!tab.isClosed()){
          await tab.keyboard.press('Escape').catch(()=>{})
          if(action.search)await item.fill('',{timeout:1200}).catch(()=>{})
          await tab.waitForTimeout(320)
          const now=await read(tab).catch(()=>null)
          if(!now||now.signature!==initial.signature)await enter(tab,app,meta.url,meta.route).catch(()=>{})
          await tab.evaluate(()=>scrollTo(0,0)).catch(()=>{})
        }
      }
    }
  }
}


export async function observe({root,browser,app,routes,out,log=console.log}){
  const dir=join(out,'screens')
  mkdirSync(dir,{recursive:true})
  const records=[],gaps=[],notes=[],queue=starts(root,routes)
  const initial=[...queue],seen=new Set()
  let session=await register(browser,app,routes).catch(e=>{log(e.message.split("\n")[0]);return undefined})
  log('Browser session '+(session?'created with local fixtures':'anonymous'))
  function learn(state){
    for(const href of state.links){
      const url=normalize(href)
      if(queue.has(url)||queue.size>=100||!/^\/[^/?#\\]/.test(url)||/\/(?:logout|signout|delete|revoke|unsubscribe)(\/|$)/i.test(url))continue
      const target=targetFor(routes,url)
      if(target)queue.set(url,target)
    }
  }
  const waitBeforeRetry=()=>new Promise(resolve=>setTimeout(resolve,1200))
  async function capture(url,r,mode,states,seed=false,retry=false){
    const meta={route:r.route,file:r.file,url,mode,guarded:r.guarded}
    const ctx=await context(browser,app,mode,r.guarded?session:undefined)
    const shots=[]
    try{
      const tab=await pageFor(ctx,app)
      const bad=[]
      tab.on('pageerror',e=>bad.push(e.message.slice(0,65)))
      tab.on('response',res=>{if(res.status()>=400&&['script','stylesheet','font'].includes(res.request().resourceType()))bad.push('Resource '+res.status())})
      const view=await enter(tab,app,url,r.route)
      if(bad.some(s=>!s.includes('Minified React error #418')))throw Error('Rendering error '+bad[0])
      if(bad.length)notes.push({...meta,reason:'Hydration warning'})
      learn(view)
      shots.push(await shot(tab,dir,meta,view))
      if(states){
        const changed=await exploreStates(tab,view,shots,meta,app,dir,seed,gaps)
        if(changed){
          session=await ctx.storageState()
          learn(changed)
          if(changed.text!==view.text)shots.push(await shot(tab,dir,{...meta,state:'With sample data'},await read(tab)))
        }
      }
    }catch(e){
      if(/crashed|target closed/i.test(e.message)&&!retry){
        await ctx.close()
        await waitBeforeRetry()
        return capture(url,r,mode,states,seed,true)
      }
      gaps.push({...meta,...(shots.length?{phase:'states'}:{}),reason:e.message.split('\n')[0].slice(0,104)})}
    finally{await ctx.close()}
    records.push(...shots)
  }
  const order=initial.filter(([u,r])=>r.guarded&&session&&!dynamic(r.route)&&routes.some(x=>dynamic(x.route)&&x.route.startsWith(u+'/')))
  for(const [url,r] of order){
    const base=records.length
    await capture(url,r,'phone',false)
    await capture(url,r,'desktop',true,true)
    const added=records.slice(base)
    if(added.some(x=>x.state==='With sample data')){
      for(const x of added){
        if(!x.state)x.state='Before adding a record'
        else if(x.state==='With sample data')delete x.state
      }
      seen.add(url+'desktop')
    }else{
      for(const row of added)if(!row.state)seen.add(url+row.mode)
    }
  }
  const templates=new Set()
  const primary=new Set()
  const next=()=>{
    for(const [url,r] of queue){
      if(!templates.has(r.route)){primary.add(url);templates.add(r.route)}
      for(const mode of Object.keys(sizes)){
        if(seen.has(url+mode))continue
        seen.add(url+mode)
        return [url,r,mode,primary.has(url)]
      }
    }
  }
  const worker=async()=>{for(let task=next();task;task=next()){
    await capture(...task)
    if(task[2]==='desktop')log(task[0]+' · '+records.length+' captures, '+gaps.length+' gaps')
  }}
  await Promise.all(Array.from({length:2},worker))
  for(const r of routes)if(![...queue.values()].some(x=>x===r))gaps.push({route:r.route,file:r.file,reason:'No observed URL for this route'})
  const aliases=[]
  for(const url of queue.keys()){
    const canonical=url.replace(/\/page\/1$/,'')
    if(canonical===url)continue
    if(Object.keys(sizes).every(mode=>{
      const image=path=>records.find(r=>r.url===path&&r.mode===mode&&!r.state)?.image
      return image(canonical)&&image(canonical)===image(url)
    }))aliases.push({url,canonical})
  }
  return {records:records.filter(r=>!aliases.some(a=>r.url===a.url)),aliases,gaps,notes,session:!!session}
}
