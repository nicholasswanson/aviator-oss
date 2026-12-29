// Explicit explore command only. A temporary checkout protects the working
// copy, not the host. Run trusted builds in a disposable, isolated runner.
import path from 'node:path'
import os from 'node:os'
import {execFileSync,spawn} from 'node:child_process'
import {createServer} from 'node:net'
import {existsSync,readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {git} from './source.mjs'

export function applications(repo,head){
  if(!/^[a-f0-9]{40}$/.test(head)||git(repo,'rev-parse','--verify',head+'^{commit}')!==head)throw Error('Expected commit')
  const entries=new Map()
  for(const row of git(repo,'ls-tree','-rz',head).split('\0')){
    const item=row.match(/^100(644|755) blob ([0-9a-f]{40})\t([^\x00-\x1f\\]+)$/)
    if(!item||item[3].split('/').some(s=>['','..','.','.git','.npmrc','node_modules','.next','dist','coverage','.yarn','.pnpm-store'].includes(s)||/^\.env(?!\.example$)/.test(s)))continue
    entries.set(item[3],{sha:item[2],mode:item[1]})
  }
  const apps=[]
  for(const [file,meta] of entries){
    if(!/(^|\/)package\.json$/.test(file))continue
    let pkg
    try{pkg=JSON.parse(git(repo,'cat-file','blob',meta.sha))}catch{continue}
    const dir=path.posix.dirname(file),deps={...pkg.dependencies,...pkg.devDependencies}
    const framework=deps.next?'next':deps.vite&&entries.has(path.posix.join(dir,'index.html'))?'vite':null
    if(framework)apps.push({dir,framework,name:pkg.name||path.basename(repo)})
  }
  apps.sort((a,b)=>a.dir.split('/').length-b.dir.split('/').length||Number(b.framework==='vite')-Number(a.framework==='vite')||a.dir.localeCompare(b.dir))
  return {entries,apps}
}

export function materializeApp(repo,entries,dir){
  const prefix=dir==='.'?'':dir+'/'
  const items=[...entries].filter(([file])=>file.startsWith(prefix))
  const bytes=execFileSync('git',['-C',repo,'cat-file','--batch'],{input:items.map(([,r])=>r.sha+'\n').join(''),maxBuffer:256e6,timeout:60000})
  const root=mkdtempSync(path.join(os.tmpdir(),'aviator-ui-'))
  try{
    let cursor=0
    for(const [file,{sha,mode}] of items){
      const end=bytes.indexOf(10,cursor)
      const [id,type,length]=bytes.toString('ascii',cursor,end).split(' ')
      const stop=end+1+Number(length)
      if(id!==sha||type!=='blob'||bytes[stop]!==10)throw Error('Cannot materialize '+file)
      const dest=path.join(root,file.slice(prefix.length))
      mkdirSync(path.dirname(dest),{recursive:true})
      writeFileSync(dest,bytes.subarray(end+1,stop),{mode:mode==='755'?0o755:0o644,flag:'wx'})
      cursor=stop+1
    }
    return root
  }catch(e){rmSync(root,{recursive:true,force:true});throw e}
}
function environment(root,install=false){
  const keep=install?['PATH','SystemRoot','HOME','HTTP_PROXY','HTTPS_PROXY','NO_PROXY','NODE_EXTRA_CA_CERTS','SSL_CERT_FILE']:['PATH','SystemRoot','NODE_EXTRA_CA_CERTS','SSL_CERT_FILE']
  const env=Object.fromEntries(keep.filter(k=>process.env[k]).map(k=>[k,process.env[k]]))
  if(!install)env.HOME=path.join(root,'.home')
  return {...env,CI:'1',HUSKY:'0',INIT_CWD:root,NEXT_TELEMETRY_DISABLED:'1',BROWSER:'none',NO_PROXY:'localhost,127.0.0.1'}
}
function processTask(cwd,command,args,env,timeout=300000){
  const child=spawn(command,args,{cwd,env,stdio:['ignore','pipe','pipe'],detached:process.platform!=='win32'})
  const stop=()=>{try{if(process.platform==='win32')child.kill();else process.kill(-child.pid,'SIGKILL')}catch{}}
  let output=''
  for(const stream of [child.stdout,child.stderr])stream.on('data',d=>{output=(output+d).slice(-3000)})
  let timer
  const done=new Promise((resolve,reject)=>{
    child.once('error',reject)
    child.once('exit',code=>{
      clearTimeout(timer)
      if(code===0)resolve()
      else reject(Error('Build process stopped ('+code+'). '+output.slice(-800)))
    })
    if(timeout)timer=setTimeout(stop,timeout)
  })
  done.catch(()=>{})
  return {stop,done,child,log:()=>output}
}
export async function installApp(root){
  const lock=existsSync(path.join(root,'package-lock.json'))
  const args=lock?['ci']:['install','--legacy-peer-deps']
  await processTask(root,'npm',[...args,'--ignore-scripts','--no-fund','--no-audit','--prefer-offline','--fetch-retries=1'],environment(root,true),600000).done
}
export function runtimeOptions(root){
  const example=path.join(root,'.env.example')
  const env={}
  const worker=existsSync(path.join(root,'public/mockServiceWorker.js'))
  if(worker&&existsSync(example))for(const line of readFileSync(example,'utf8').split(/\r?\n/)){
    const pair=line.match(/^(VITE_\w+)=(.*)$/)
    if(!pair)continue
    const [,name,val]=pair
    if(/MOCK/.test(name)&&/^true$/i.test(val.trim()))env[name]='true'
    if(/API_(URL|BASE_URL)$/.test(name))env[name]='/__aviator_local_api'
  }
  return {env,mocked:worker&&Object.values(env).includes('true')&&Object.values(env).includes('/__aviator_local_api')}
}
export async function buildApp(root,framework){
  const env={...environment(root),...runtimeOptions(root).env,NODE_ENV:'production'}
  if(framework==='next'){
    for(const k of ['HTTP_PROXY','HTTPS_PROXY'])if(process.env[k])env[k]=process.env[k]
    const version=JSON.parse(readFileSync(path.join(root,'node_modules/next/package.json'),'utf8')).version
    await processTask(root,process.execPath,['node_modules/next/dist/bin/next','build',...(/^15\./.test(version)?['--no-lint']:[])],env,360000).done
  }else{
    await processTask(root,process.execPath,['node_modules/vite/bin/vite.js','build','--base','/'],env,240000).done
  }
}
export async function runApp(root,framework){
  const socket=createServer()
  await new Promise((ok,no)=>socket.once('error',no).listen(0,'127.0.0.1',ok))
  const {port}=socket.address()
  await new Promise(ok=>socket.close(ok))
  const {env,mocked}=runtimeOptions(root)
  const origin='http://127.0.0.1:'+port
  const args=framework==='next'?['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)]:
    ['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',String(port),'--strictPort']
  const server=processTask(root,process.execPath,args,{...environment(root),...env,NODE_ENV:'production'},0)
  try{
    for(let i=0;i<120;i++){
      if(server.child.exitCode!==null)await server.done
      try{
        const res=await fetch(origin,{redirect:'manual',signal:AbortSignal.timeout(5000)})
        await res.body?.cancel()
        if(res.status<500)return {origin,mocked,stop:server.stop}
      }catch{}
      await wait(150)
    }
    throw Error('Local application did not start. '+server.log().slice(-350))
  }catch(e){server.stop();throw e}
}
