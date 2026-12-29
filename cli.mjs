#!/usr/bin/env node
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {parseArgs} from 'node:util'
import {buildEditions} from './src/editions.mjs'
import {preview, geometryScript} from './src/preview.mjs'
import {activityLog,periodSource} from './src/period.mjs'
import {mapWithAgent,applyMap,storeMap} from './src/mapping.mjs'
import {model as plans,workspace,edit,dispatch,key,mappingBrief} from './src/workspace.mjs'
import {digest,readSources,git} from './src/source.mjs'
import {inspectRun} from './src/runner.mjs'
import {json, run} from './src/model.mjs'
import {capture,readFrames,timeline} from './src/timeline.mjs'

const raw=process.argv.slice(2),sep=raw.indexOf('--')
const {values,positionals} = parseArgs({args:sep<0?raw:raw.slice(0,sep),allowPositionals:true,options:{
  trust:{type:'boolean'},watch:{type:'boolean'},app:{type:'string'},
  limit:{type:'string'},adapter:{type:'string'},task:{type:'string'},input:{type:'string'},agent:{type:'string'},evidence:{type:'string'},result:{type:'string'},note:{type:'string'},interpret:{type:'boolean'},proposal:{type:'string'},
  workspace:{type:'string',short:'w'},snapshots:{type:'string'},timeline:{type:'string'},discovered:{type:'boolean'},out:{type:'string',short:'o'},port:{type:'string'},help:{type:'boolean',short:'h'}
}})
const [action='serve',...roots]=positionals
const targets=new Map(),token=key('session')
const preset={command:values.agent,args:sep<0?[]:raw.slice(sep+1)}
if(values.help){
  console.log('aviator explore repo --trust --out directory [--app relative-directory] [--watch] [--port 4188] [--limit 1]')
  console.log('aviator record-ui repo --out new-directory [--limit 18] [--input editions.json] [--adapter /path/to/trusted-renderer.mjs]')
  console.log('aviator [serve | export | scan | discover] [repo …] [--workspace projects.json] [--out file] [--port 4188] [--discovered] [--interpret --agent executable -- args...] [--snapshots dir] [--timeline dir-or-json]')
  console.log('aviator [plan | map-brief | map --input file.json | map --agent /absolute/path -- args... | import --input file.json | brief --task id | work --task id [--agent /absolute/executable -- args...] | report --task id --evidence text | review --task id --result accepted|revise --note text] repo')
  process.exit(0)
}
function load(){
  const file=values.workspace ? path.resolve(values.workspace) : !roots.length && fileURLToPath(new URL('./examples/demo.json',import.meta.url))
  const specs=file?json(file).projects:roots.map(root=>({root}))
  if (!specs?.length||file&&roots.length)throw new Error('Supply repo directories or a workspace with projects')
  const projects=specs.map(s=>{
    const dir=file?path.dirname(file):process.cwd(),root=path.resolve(dir,s.root||'.')
    if(s.editions){
      if(!['scan','export'].includes(action)||values.timeline||values.snapshots)throw Error('Historical workspaces support scan and export. Use a checkout for agent runs and path capture.')
      return buildEditions(json(path.resolve(dir,s.editions)))
    }
    const p=run(s,dir,{onlyDiscovery:action==='discover'})
    if(s.example&&['export','serve'].includes(action))p.example=json(path.resolve(dir,s.example))
    targets.set(p.id,root)
    if(s.period)p.period=periodSource(path.resolve(dir,s.period),p)
    else if(p.checkout&&!['export','discover','scan'].includes(action))p.period=activityLog(root,p)
    const proposal=s.proposal||values.proposal
    const explicit=proposal&&p.checkout&&!s.period&&!p.period
    if(explicit)p.period=activityLog(root,p)
    if(proposal||action==='map'&&values.agent&&!values.input||['serve','map-brief','plan','work','brief','report','review','import'].includes(action))applyMap(root,p,proposal?path.resolve(dir,proposal):null)
    if(explicit){
      // An explicit export may show cited revisions, never the rest of a private log.
      const refs=new Set(p.reading?.impact?.flatMap(x=>x.refs))
      if(refs.size)p.period={...p.period,partial:true,records:p.period.records.filter(x=>refs.has(x.head)).map(x=>({...x,subject:'Cited revision'}))}
      else delete p.period
    }
    if(action==='serve'){
      p.plan=publicPlan(workspace(root,true))
      p.canRun=p.checkout
      p.agent=!!preset.command
    }
    return p
  })
  if(new Set(projects.map(p=>p.id)).size!==projects.length)throw new Error('Assign a distinct project id in your workspace')
  if(values.snapshots)for(const p of projects){
    const record=capture(p)
    const directory=path.resolve(values.snapshots,digest(p.id))
    mkdirSync(directory,{recursive:true})
    const file=path.join(directory,record.report.snapshot+'.json')
    try{writeFileSync(file,JSON.stringify(record,null,2)+'\n',{flag:'wx'})}
    catch(e){if(e.code!=='EEXIST')throw e}
  }
  const inputs=new Set([values.timeline,values.snapshots].filter(Boolean).map(f=>path.resolve(f)))
  if(inputs.size&&action!=='discover')for(const p of projects){
    const history=timeline(p,[...inputs].flatMap(f=>readFrames(f,p.id)))
    if(history)p.timeline=history
  }
  return {format:1,projects,preferDiscovery:!!values.discovered||!!values.timeline}
}
function publicPlan(w){
  return JSON.parse(JSON.stringify(w,(k,v)=>k==='worktree'?undefined:v))
}
const asset=name=>readFileSync(new URL('./web/'+name,import.meta.url),'utf8')
function render(data,live=false){
  const payload=JSON.stringify({...data,live,...(live?{token}:{})}).replaceAll('<','\\u003c')
  const blocks = {
    '/*STYLES*/': asset('styles.css')+'\n'+asset('overview.css')+'\n'+asset('landscape.css')+'\n'+asset('editions.css')+'\n'+asset('surfaces.css'),
    '<!--SNAPSHOT-->': preview(data),
    '/*SCRIPT*/': "(()=>{\n'use strict'\n"+geometryScript+'\n'+asset('timeline.js')+'\n'+asset('programs.js').replace('export function programModel','function programModel')+'\n'+asset('return.js').replace('export function returnModel','function returnModel')+'\n'+asset('depth.js').replaceAll('export function ','function ')+'\n'+asset('atlas.js').replaceAll('export function ','function ')+'\n'+asset('editions.js').replace('export function ','function ')+'\n'+asset('overview.js').replace('/*LANDSCAPE*/',()=>asset('landscape.js')+'\n'+asset('playback.js')+'\n'+asset('screen-model.js').replaceAll('export function ','function ')+'\n'+asset('surfaces.js'))+'\n'+asset('app.js')+'\n})()',
    '/*PAYLOAD*/': payload
  }
  return asset('index.html').replace(/<!--SNAPSHOT-->|\/\*(?:STYLES|SCRIPT|PAYLOAD)\*\//g, key=>blocks[key])
}
function output(file,text){
  mkdirSync(path.dirname(file),{recursive:true})
  writeFileSync(file,text)
  console.error('Saved '+path.resolve(file))
}
function serve(){
  const port=Number(values.port??4188)
  if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid port')
  if(values.interpret){
    if(roots.length!==1||values.workspace||values.proposal)throw Error('Use --interpret with exactly one local Git checkout.')
    const root=path.resolve(roots[0]),p=run({root})
    if(p.checkout)p.period=activityLog(root,p)
    applyMap(root,p)
    mapWithAgent(root,p,preset)
  }
  let model=load(),body=JSON.stringify(model)
  let problem=null
  const server=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-src https: http://localhost:* http://127.0.0.1:* http://[::1]:*; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)){res.writeHead(403).end();return}
    if(req.method==='POST'&&req.url==='/plan'){
      res.setHeader('Content-Type','application/json')
      if(req.headers.origin!=='http://'+req.headers.host||req.headers['x-aviator']!==token||req.headers['content-type']!=='application/json'){
        res.writeHead(403).end('{}');return
      }
      try{
        let raw=''
        req.setEncoding('utf8')
        for await(const chunk of req){raw+=chunk;if(raw.length>500000)throw Error('Request too large.')}
        const {id,seq,message}=JSON.parse(raw),root=targets.get(id)
        if(!root||!Number.isInteger(seq))throw Error('Unknown project or revision.')
        const current=load(),p=current.projects.find(x=>x.id===id)
        if(!p)throw Error('Unknown project.')
        if(message.type==='source'){
          const file=message.file
          if(typeof file!=='string'||!Object.hasOwn(p.imports,file))throw Error('Unavailable source.')
          const source=readSources(root).files.get(file)
          if(!source||digest(source)!==p.overview.stamps[file])throw Error('Source changed. Refresh first.')
          const lines=source.split('\n'),focus=Number.isSafeInteger(message.line)?message.line:1
          const start=Math.max(0,Math.min(lines.length-1,focus-12))
          res.end(JSON.stringify({text:lines.slice(start,start+160).map((line,i)=>String(i+start+1).padStart(4)+'  '+line).join('\n').slice(0,48000),start,total:lines.length}));return
        }
        if(message.type==='diff'){
          const [,task]=plans.find(p.plan,message.id),r=task.run
          if(!r)throw Error('No branch available.')
          const current=inspectRun({root,runId:r.runId,base:r.base})
          if(current.fingerprint!==message.seen?.fingerprint)throw Error('The run changed. Refresh the task first.')
          const paths=current.files.filter(f=>Object.hasOwn(p.imports,f))
          const diff=paths.length?git(current.worktree,'--literal-pathspecs','diff','--no-ext-diff','--no-textconv','--unified=3',current.base,'--',...paths):''
          res.end(JSON.stringify({text:diff.slice(0,64000),limited:diff.length>64000||paths.length!==current.files.length}));return
        }
        if(p.plan.seq!==seq)throw Error('Plan updated. Refresh before continuing.')
        if(['report','decision'].includes(message.type)&&!message.seen)throw Error('Check the displayed revision first.')
        if(message.type==='dispatch'){
          if(!p.canRun)throw Error('A local checkout is required.')
          if(message.automatic&&!preset.command)throw Error('No agent configured.')
          const job=dispatch(root,p,message.id,message.automatic?preset:{},seq)
          // Preparation and the initial durable record precede agent execution.
          if(message.automatic&&workspace(root).seq!==seq)job.catch(e=>console.error(e.message))
          else await job
        }else edit(root,p,message,seq)
        model=load();body=JSON.stringify(model)
        res.end(JSON.stringify(model.projects.find(x=>x.id===id)))
      }catch(e){res.writeHead(409).end(JSON.stringify({error:e.message}))}
      return
    }
    if(req.method!=='GET'){res.writeHead(403).end();return}
    if(req.url==='/') {res.setHeader('Content-Type','text/html; charset=utf-8');res.end(render(model,true));return}
    if(req.url==='/map.json'){
      res.setHeader('Content-Type','application/json')
      if(problem)res.writeHead(503).end('{}')
      else res.end(body)
      return
    }
    res.writeHead(404).end()
  })
  server.listen(port,'127.0.0.1',()=>console.log('Aviator  http://127.0.0.1:'+port))
  setInterval(()=>{
    try{
      const next=load(),s=JSON.stringify(next)
      if(s!==body){model=next;body=s;console.log('Map updated at '+new Date().toISOString())}
      problem=null
    }catch(e){
      if(problem!==e.message)console.error('Last good map retained. '+e.message)
      problem=e.message
    }
  },4000).unref()
}
try{
  if(action==='explore'){
    if(roots.length!==1)throw Error('Choose one local checkout to explore.')
    const {explore}=await import('./src/explore.mjs')
    await explore(path.resolve(roots[0]),values,project=>render({format:1,projects:[project]}))
  }else if(action==='record-ui'){
    if(roots.length!==1)throw Error('Choose one checkout to record.')
    const {recordUI}=await import('./src/record-ui.mjs')
    const project=await recordUI(path.resolve(roots[0]),values)
    output(path.join(values.out,'index.html'),render({format:1,projects:[project]}))
  }else if(action==='serve')serve()
  else if(action==='export')output(values.out||'dist/aviator.html',render(load()))
  else if(action==='scan'||action==='discover'){
    const text=JSON.stringify(load(),null,2)+'\n'
    if(values.out)output(values.out,text)
    else process.stdout.write(text)
  } else {
    if(!['map','work','report','review','brief','map-brief','import','plan'].includes(action))throw Error('Unknown command. Run with --help.')
    const all=load().projects
    if(all.length!==1)throw Error('Supply one project.')
    const p=all[0],root=targets.get(p.id),w=workspace(root,true)
    let result
    const id=values.task
    if(action==='map')result=values.input?storeMap(root,p,json(values.input)):mapWithAgent(root,p,preset)
    if(action==='plan')result={areas:plans.areas(p,w),...w}
    if(action==='import')result=edit(root,p,{type:'import',value:json(values.input)},w.seq)
    if(action==='map-brief')result=mappingBrief(p)
    if(action==='brief')result=plans.brief(p,w,id)
    if(action==='report')result=edit(root,p,{type:'report',id,evidence:values.evidence},w.seq)
    if(action==='review')result=edit(root,p,{type:'decision',id,result:values.result,note:values.note},w.seq)
    if(action==='work'){
      const controller=new AbortController()
      process.once('SIGINT',()=>controller.abort())
      result=await dispatch(root,p,id,preset,w.seq,controller.signal)
      if(['failed','cancelled'].includes(result.status))process.exitCode=1
    }
    const content=typeof result==='string'?result:JSON.stringify(result,null,2)
    if(values.out)output(values.out,content+'\n')
    else console.log(content)
  }
}catch(e){console.error('Aviator: '+e.message);process.exitCode=1}
