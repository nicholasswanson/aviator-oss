// Trusted, opt-in application builds. Indexing and ordinary exports never call this.
import path from 'node:path'
import {PNG} from 'pngjs'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync,mkdirSync,rmSync,renameSync,readdirSync,realpathSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {applications,materializeApp,installApp,buildApp,runApp} from './app-runtime.mjs'
import {observe} from './observe.mjs'
import {routePlan} from './route-plan.mjs'
import {digest,git} from './source.mjs'
import {buildEditions} from './editions.mjs'
import {watchView} from './watch-view.mjs'

const isDynamic=s=>/^[:*[]/.test(s)
const words=s=>s.replace(/[-_]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase()).trim()
function describe(route){
  const parts=route.split('/').filter(Boolean)
  const base=parts.filter(x=>!isDynamic(x))
  const account=/^(auth|sign-?in|sign-?up|login|register|profile|account)$/
  const group=base[0]==='app'&&base[1]?base[1]:base[0]
  const area=!group||/^(404|app|home|index)$/.test(group)?'Overview':account.test(group)?'Account':words(group)
  const label=route==='*'||route==='/404'?'Page not found':route==='/'?'Home':route==='/app'?'Dashboard':
    words(base.at(-1)||'Page')+(isDynamic(parts.at(-1))?' detail':'')
  return {label:label.slice(0,60),area:area.slice(0,46)}
}
const keyOf=r=>JSON.stringify([r.url,r.state||''])
const validImage=/^[a-f0-9]{64}\.png$/
export function checkImage(out,name){
  if(!validImage.test(name))throw Error('Invalid screenshot path')
  const bytes=readFileSync(path.join(out,'screens',name))
  if(createHash('sha256').update(bytes).digest('hex')+'.png'!==name)throw Error('Changed screenshot '+name)
}
function variantsFor(rows,r,fixture){
  const variants=new Map()
  for(const x of rows.filter(x=>x.route===r.route&&x.file===r.file)){
    const key=keyOf(x)
    const v=variants.get(key)||{key,url:x.url,state:x.state||'',label:[x.url,x.state].filter(Boolean).join(' · ')}
    v[x.mode]=x.image
    v[x.mode+'Text']=x.content
    if(x.overflow)v[x.mode+'Overflow']=true
    if(x.unstable)v[x.mode+'Moving']=true
    variants.set(key,v)
  }
  for(const g of r.gaps||[]){
    if(g.phase==='states'||!g.url||g.reason==='HTTP 404'||variants.has(keyOf(g)))continue
    variants.set(keyOf(g),{key:keyOf(g),url:g.url,state:'',label:g.url,missing:true})
  }
  const all=[...variants.values()].sort((a,b)=>Number(!!a.state)-Number(!!b.state)||a.url.localeCompare(b.url)||a.state.localeCompare(b.state))
  // New disposable records receive a fresh ID on each build. Only associate
  // a unique synthetic instance in the same route, never two arbitrary IDs.
  if(fixture&&r.guarded&&new Set(all.map(v=>v.url)).size===1&&r.route.split('/').some(isDynamic)){
    for(const v of all)v.key=JSON.stringify([r.route,v.state])
  }
  return all
}
// Keep both original PNGs even when subpixel antialiasing changes a few
// values. Never suppress a text change, a size change or a high-contrast edit.
export function paintNoise(a,b){
  const left=PNG.sync.read(a),right=PNG.sync.read(b)
  if(left.width!==right.width||left.height!==right.height)return false
  // Measure the area weighted by contrast. Changing a full-opacity pixel
  // from black to white costs 255². A broad tint or a sharp edge still wins.
  let energy=0
  for(let i=0;i<left.data.length;i+=4){
    if(left.data.readUInt32LE(i)===right.data.readUInt32LE(i))continue
    let peak=0
    for(let k=i;k<i+4;k++)peak=Math.max(peak,Math.abs(left.data[k]-right.data[k]))
    energy+=peak*peak
    if(peak>48||energy>=255*255)return false
  }
  return true
}
export function assemble(reports,name,id,out){
  const frames=[]
  let prior={},last
  for(const report of reports){
    const {head,time,headline,routes,records,evidence,session}=report
    const pages={},current={},catalog=[],screens=[],goals={},areas=new Map(),affected=[]
    for(const r of routes){
      const {route,file,blob}=r
      if(!/^[a-f0-9]{40}$/.test(blob))throw Error('Missing route blob for '+file)
      const key='screen-'+digest(route),{area,label}=describe(route)
      const group=areas.get(area)||{id:'area-'+digest(area),name:area,goals:[]}
      group.goals.push(key)
      areas.set(area,group)
      goals[key]={from:0,name:label,topic:label.slice(0,36),outcome:'Inspect '+label+' and its recorded states.',paths:[(route==='*'?'*':route.slice(1))+'$']}
      catalog.push({key:file,route:route==='*'?'/*':route,label})
      current[file]=blob
      if(prior[file]!==blob)pages[file]=blob
      const variants=variantsFor(records,{...r,gaps:report.gaps.filter(g=>g.route===r.route)},session)
      const preferred=variants.find(v=>!v.state&&!v.missing)||variants.find(v=>!v.state)
      const link=route==='*'?'/*':route
      const previous=last?.screens.find(s=>s.route===link)
      const row={head,route:link,file,blob,kind:'app',fixture:!!(session&&r.guarded),variants,
        gaps:report.gaps.filter(g=>g.route===route).map(({mode,url,reason,phase,state})=>({mode,url,reason,phase,state}))}
      let changed=false
      for(const v of variants){
        const before=previous?.variants.find(b=>b.key===v.key)
        for(const mode of ['desktop','phone']){
          if(!before?.[mode]||!v[mode]||before[mode]===v[mode])continue
          const text=v[mode+'Text']
          const image=name=>readFileSync(path.join(out,'screens',name))
          if(text&&text===before[mode+'Text']&&(before[mode+'Moving']||v[mode+'Moving'])){
            v[mode+'Unclear']=true
          }else if(out&&text&&text===before[mode+'Text']&&paintNoise(image(before[mode]),image(v[mode]))){
            v[mode+'Noise']=true
          }else changed=true
        }
      }
      if(preferred)Object.assign(row,preferred)
      screens.push(row)
      if(last&&(changed||pages[file]||!previous))affected.push(key)
    }
    for(const file of Object.keys(prior))if(!current[file])pages[file]=null
    prior=current
    const [goal,...also]=affected
    last={head,time,headline,pages,evidence,catalog,screens,goals,productAreas:[...areas.values()],goal:goal||null,also,
      summary:!frames.length?'First recorded build.':goal?'Compare this build with the earlier screen.':'No confirmed screen change.'}
    frames.push(last)
  }
  return buildEditions({version:1,localHistory:true,explored:true,id,name,repo:'',root:'',routes:'',purpose:('Interface history for '+name).slice(0,120),
    frames,productAreas:last.productAreas,goals:last.goals,journeys:[],customers:[],changes:[]})
}
const atomic=(dest,bytes)=>{
  const pending=dest+'.'+process.pid+'.tmp'
  writeFileSync(pending,bytes,{flag:'wx'})
  renameSync(pending,dest)
}
async function record(repo,head,app,entries,out,previous){
  const {dir,framework}=app
  const root=materializeApp(repo,entries,dir)
  let server,browser
  try{
    const plan=routePlan(root,framework)
    if(!plan.routes.length)throw Error('No supported route templates')
    const fileAt=file=>path.posix.join(dir,file)
    const routes=plan.routes.map(r=>({...r,file:fileAt(r.file),source:fileAt(r.source),blob:entries.get(fileAt(r.file))?.sha}))
    console.log(framework+' · '+dir+' · '+routes.length+' templates · '+head.slice(0,8))
    const require=createRequire(path.join(process.cwd(),'package.json'))
    let chromium
    try{({chromium}=require('playwright'))}catch{
      try{({chromium}=require('playwright-core'))}catch{throw Error('Install Playwright and Chromium. See docs/recording.md.')}
    }
    await installApp(root)
    console.log('Building '+head.slice(0,8))
    await buildApp(root,framework)
    server=await runApp(root,framework)
    browser=await chromium.launch({executablePath:process.env.AVIATOR_CHROMIUM||undefined,args:['--disable-dev-shm-usage','--disable-gpu','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']})
    const result=await observe({root,browser,app:server,routes,out})
    const [date,headline]=git(repo,'show','-s','--format=%cI%n%s',head).split('\n')
    const touched=previous?git(repo,'diff','--name-only','-z',previous,head,'--',dir).split('\0'):[]
    const evidence=Object.fromEntries(touched.filter(f=>entries.has(f)&&!/[?#]/.test(f)&&/\.(?:html?|[mc]?[jt]sx?|css|mdx?|svg)$/i.test(f)).slice(0,50).map(f=>[f,entries.get(f).sha]))
    return {head,dir,framework,time:new Date(date).toISOString(),headline:headline||head.slice(0,8),routes,skipped:plan.skipped,evidence,...result}
  }finally{
    try{await browser?.close()}finally{server?.stop();rmSync(root,{recursive:true,force:true})}
  }
}
export async function explore(repo,options,render){
  if(!options.trust)throw Error('Building apps executes repository code. Use --trust only in a disposable environment you control.')
  if(!options.out)throw Error('Choose an output directory with --out.')
  const count=Number(options.limit??1)
  if(!Number.isInteger(count)||count<1||count>100)throw Error('Choose 1–100 checkpoints.')
  const out=path.resolve(options.out),manifest=path.join(out,'history.json')
  const id='explore-'+digest(realpathSync(repo))
  if(existsSync(out)&&readdirSync(out).length&&!existsSync(manifest))throw Error('Choose an empty output directory.')
  mkdirSync(path.join(out,'reports'),{recursive:true})
  const history=existsSync(manifest)?JSON.parse(readFileSync(manifest,'utf8')):{id,version:1,heads:[]}
  if(history.id!==id||history.version!==1)throw Error('Output belongs to a different checkout.')
  const file=head=>{
    if(!/^[a-f0-9]{40}$/.test(head))throw Error('Invalid commit')
    return path.join(out,'reports',head+'.json')
  }
  const reports=history.heads.map(h=>{
    const r=JSON.parse(readFileSync(file(h),'utf8'))
    if(r.head!==h)throw Error('Report does not match revision')
    const {entries}=applications(repo,h)
    for(const route of r.routes)if(!route.blob||entries.get(route.file)?.sha!==route.blob)throw Error('Incorrect route blob')
    for(const x of r.records){
      if(!r.routes.some(route=>route.route===x.route&&route.file===x.file))throw Error('Incorrect screen source')
      checkImage(out,x.image)
    }
    return r
  })
  let viewer
  const save=async()=>{
    const project=assemble(reports,history.name,id,out)
    atomic(path.join(out,'index.html'),render(project))
    if(options.watch){
      if(!viewer){
        viewer=await watchView(out,Number(options.port??0))
        console.log('Following local builds at '+viewer.url)
      }
      viewer.update(reports.at(-1).head)
    }
    console.log('Saved '+out+'/index.html · '+reports.length+' revisions')
  }
  let stop=false
  const halt=()=>{stop=true}
  process.on('SIGINT',halt)
  process.on('SIGTERM',halt)
  try{
    let initial=true
    do{
      const head=git(repo,'rev-parse','HEAD'),last=history.heads.at(-1)
      if(last===head){
        if(initial)await save()
      }else{
        const walk=last?last+'..'+head:head
        const heads=git(repo,'rev-list','--first-parent','--max-count='+count,walk).split('\n').filter(Boolean).reverse()
        if(last&&!git(repo,'rev-list','--first-parent',head).split('\n').includes(last))throw Error('History diverged. Use a new output directory.')
        for(const next of heads){
          if(stop)break
          if(history.heads.length>=100)throw Error('100 checkpoints reached. Start a new archive.')
          const {entries,apps}=applications(repo,next)
          const chosen=options.app??history.app
          const app=chosen?apps.find(a=>a.dir===chosen):apps[0]
          if(!app||history.app&&app.dir!==history.app)throw Error('Choose a supported Next.js or Vite app with --app.')
          if(apps.length>1)console.log('Selected '+app.dir+' from '+apps.map(a=>a.dir).join(', '))
          history.app=app.dir
          history.name=String(app.name).split('/').at(-1).slice(0,80)
          if(!existsSync(manifest))atomic(manifest,JSON.stringify(history))
          const report=await record(repo,next,app,entries,out,history.heads.at(-1))
          for(const x of report.records)checkImage(out,x.image)
          reports.push(report)
          atomic(file(next),JSON.stringify(report,null,2))
          await save()
          history.heads.push(next)
          atomic(manifest,JSON.stringify(history,null,2))
        }
      }
      initial=false
      if(!options.watch||stop)break
      await wait(1500)
    }while(!stop)
  }finally{
    viewer?.close()
    process.off('SIGINT',halt)
    process.off('SIGTERM',halt)
  }
}
