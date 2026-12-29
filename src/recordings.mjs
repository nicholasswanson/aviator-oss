import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {editionAt} from '../web/editions.js'
import {programModel} from '../web/programs.js'

export const sizes={desktop:{width:1080,height:600},phone:{width:390,height:520}}
const variants=Object.keys(sizes)
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const ensure=(value,message)=>{if(!value)throw Error(message)}
const types=new Set(['app','component'])
const keyOf=({head,file})=>JSON.stringify([head,file])
const signature=(data,ext)=>ext==='png'?data.subarray(0,8).toString('hex')==='89504e470d0a1a0a':
  ext==='webp'&&data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP'

export function inventory(book){
  const model=programModel()
  return book.frames.map((frame,i)=>{
    const p=editionAt(book,i,model)
    return {frame,pages:p.overview.surfaces.map(s=>({
      head:frame.head,file:s.file,route:s.url,blob:p.overview.stamps[s.file]
    }))}
  })
}

// Recording is intentionally separate from indexing. Each browser context
// starts empty and can only reach resources served by the chosen adapter.
export async function recordBook({book,browser,dir,prepare,encode,strict=false,log=console.log}){
  const manifest={version:1,project:book.id,repo:book.repo,sizes,records:[]}
  mkdirSync(dir,{recursive:true})
  for(const {frame,pages} of inventory(book)){
    if(!pages.length)continue
    const run=await prepare({frame,pages})
    try{
      ensure(types.has(run.kind),'Expected an app or component renderer')
      for(const page of pages.filter(run.include||(()=>true))){
        const row={...page,kind:run.kind,fixture:!!run.fixture}
        for(const [mode,viewport] of Object.entries(sizes)){
          const ctx=await browser.newContext({viewport,locale:'en-US',timezoneId:'UTC',reducedMotion:'reduce',colorScheme:'light',serviceWorkers:'block'})
          try{
            await ctx.route('**/*',request=>run.request?run.request(request,page):request.abort())
            await ctx.routeWebSocket?.('**/*',socket=>socket.close())
            const tab=await ctx.newPage()
            tab.setDefaultTimeout(8000)
            const errors=[]
            tab.on('pageerror',e=>errors.push(e))
            const required=req=>['script','stylesheet','font','image'].includes(req.resourceType())
            const missing=req=>{if(required(req))errors.push(Error('Missing '+req.resourceType()))}
            tab.on('requestfailed',missing)
            tab.on('response',res=>{if(res.status()>=400)missing(res.request())})
            await run.mount(tab,page,mode)
            await tab.evaluate(async()=>{
              await document.fonts.ready
              for(const animation of document.getAnimations())if(Number.isFinite(animation.effect?.getComputedTiming().endTime))animation.finish()
              await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
            })
            const {height,content}=await tab.evaluate(()=>({height:document.documentElement.scrollHeight,
              content:!!document.body.innerText.trim()||!!document.querySelector('img,canvas,svg')}))
            ensure(content&&height<=8192,'Blank or oversized page')
            const png=await tab.screenshot({animations:'disabled',caret:'hide',fullPage:true,timeout:10000})
            if(errors.length)throw errors[0]
            const bytes=encode?await encode(png):png,ext=encode?'webp':'png'
            ensure(signature(bytes,ext)&&bytes.length<=8e6,'Unsupported or oversized image')
            const name=digest(bytes)+'.'+ext
            const dest=join(dir,name)
            if(!existsSync(dest))writeFileSync(dest,bytes,{flag:'wx'})
            else ensure(digest(readFileSync(dest))===digest(bytes),'Corrupt recording cache')
            row[mode]=name
          }catch(e){
            if(strict)throw Error(page.route+' '+mode+' '+frame.head+': '+e.message,{cause:e})
            log('Skipped '+page.route+' at '+frame.head.slice(0,7)+' ('+mode+'). No verified capture.')
          }finally{await ctx.close()}
        }
        if(variants.some(k=>row[k]))manifest.records.push(row)
      }
    }finally{await run.close?.()}
    log(frame.head.slice(0,7)+' · '+manifest.records.length+' screens recorded so far')
  }
  ensure(manifest.records.length,'No screens could be captured')
  writeFileSync(join(dir,'index.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'})
  return manifest
}

// Only replay images whose bytes, project, exact tree entry and route match.
// Identical images can be shared by different commits after separate renders.
export function attachRecordings(book,manifest,readImage){
  ensure(manifest?.version===1&&manifest.project===book.id&&manifest.repo===book.repo,'Wrong capture project')
  for(const k of variants)for(const d of ['width','height'])ensure(manifest.sizes?.[k]?.[d]===sizes[k][d],'Wrong capture viewport')
  const all=new Map(),assets=new Map(),seen=new Set()
  const frames=book.frames.map(f=>({...f,screens:[]}))
  for(const [i,{pages}] of inventory(book).entries())for(const page of pages)all.set(keyOf(page),{page,frame:frames[i]})
  for(const row of manifest.records){
    const key=keyOf(row),entry=all.get(key)
    ensure(entry&&!seen.has(key)&&entry.page.blob===row.blob&&entry.page.route===row.route,'Stale or duplicate screen capture')
    seen.add(key)
    ensure(types.has(row.kind)&&typeof row.fixture==='boolean','Unknown rendering mode')
    const shot={...entry.page,kind:row.kind,fixture:row.fixture}
    for(const mode of variants){
      const name=row[mode]
      if(name==null)continue
      ensure(typeof name==='string'&&/^[\da-f]{64}\.(png|webp)$/.test(name),'Invalid recording asset')
      if(!assets.has(name)){
        const data=readImage(name)
        ensure(data.length<=8e6&&signature(data,name.split('.')[1])&&digest(data)===name.slice(0,64),'Recording bytes do not match')
        assets.set(name,data)
      }
      shot[mode]=name
    }
    ensure(shot.phone||shot.desktop,'Missing capture bytes')
    entry.frame.screens.push(shot)
  }
  return {book:{...book,frames},assets}
}
