// Explicit, local browser pass. No discovery, scan, export or server request
// runs the target application. The default renderer reads only regular Git blobs.
import path from 'node:path'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {git,digest} from './source.mjs'
import {attachRecordings,recordBook} from './recordings.mjs'
import {buildEditions} from './editions.mjs'

const ignore=/(^|\/)(\.|node_modules\/|dist\/|coverage\/|__tests__\/|vendor\/)/
const mime={html:'text/html',htm:'text/html',css:'text/css',js:'text/javascript',mjs:'text/javascript',json:'application/json',svg:'image/svg+xml',webp:'image/webp',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',ico:'image/x-icon',woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',avif:'image/avif',gif:'image/gif'}
export function gitTree(root,head){
  if(!/^[0-9a-f]{40}$/.test(head)||git(root,'rev-parse','--verify',head+'^{commit}')!==head)throw Error('Expected an exact Git commit')
  const tree=new Map()
  for(const line of git(root,'ls-tree','-rz',head).split('\0')){
    const match=line.match(/^100(?:644|755) blob ([0-9a-f]{40})\t([^\x00-\x1f\\]+)$/)
    if(match&&!ignore.test(match[2])&&!match[2].includes('/../'))tree.set(match[2],match[1])
  }
  function read(file){
    const blob=tree.get(file)
    if(!blob)throw Error('No regular source at '+file)
    return execFileSync('git',['-C',root,'cat-file','blob',blob],{maxBuffer:16e6,timeout:12000})
  }
  return {head,tree,read,repository:root}
}

// Start a history without a curated study. Keep file edits separate from
// changes to the pixels. Never invent a journey, deployment or customer action.
export function repositoryBook(root,count=18,framework=false){
  if(!Number.isInteger(count)||count<2||count>100)throw Error('Choose 2–100 commits')
  const commits=git(root,'rev-list','--first-parent','--max-count='+count,'HEAD').split('\n').reverse()
  let previous=new Map()
  const frames=[]
  for(const head of commits){
    const {tree}=gitTree(root,head)
    const current=new Map([...tree].filter(([file])=>/\.html?$/i.test(file)||framework&&/(^|\/)page\.[jt]sx$/.test(file)))
    if(!current.size&&!frames.length)continue
    if(current.size>150)throw Error('Use a scoped checkpoint file for more than 150 routes.')
    const paths=[...new Set([...previous.keys(),...current.keys()])]
    const pages=Object.fromEntries(paths.filter(k=>previous.get(k)!==current.get(k)).map(k=>[k,current.get(k)||null]))
    previous=current
    const [date,headline]=git(root,'show','-s','--format=%cI%n%s',head).split('\n')
    const touched=git(root,'diff-tree','--root','-m','--no-commit-id','-r','-z','--name-only',head).split('\0')
    const evidence=Object.fromEntries(touched.filter(f=>tree.has(f)&&/\.(?:html?|[mc]?[tj]sx?|css|svg)$/i.test(f)&&!/[?#]/.test(f)).slice(0,30).map(f=>[f,tree.get(f)]))
    frames.push({head,time:new Date(date).toISOString(),headline:headline||head.slice(0,7),summary:'Recorded Git revision. Inspect the screen to compare its appearance.',goal:'browse',also:[],pages,evidence})
  }
  if(frames.length<2)throw Error('Expected two or more revisions containing HTML or a configured app renderer.')
  const name=path.basename(path.resolve(root))
  return {version:1,localHistory:true,repo:'',id:'local-'+digest(name+frames[0].head),name,root:'',routes:'',purpose:'Interface history for '+name,frames,
    productAreas:[{id:'site',name:'Product',goals:['browse']}],goals:{browse:{from:0,topic:'Screens',name:'Explore screens',outcome:'Compare screens across revisions.',paths:['']}},
    journeys:[],customers:[],changes:[]}
}

export function staticRenderer({tree,read}){
  const origin='https://aviator.invalid'
  return {
    kind:'app',fixture:false,include:s=>/\.html?$/i.test(s.file),
    async request(request,screen){
      const req=request.request(),url=new URL(req.url())
      const abort=()=>request.abort('blockedbyclient')
      if(req.method()!=='GET'||url.origin!==origin)return abort()
      let file
      try{file=decodeURIComponent(url.pathname.slice(1))}catch{return abort()}
      if(!file||file.endsWith('/'))file+='index.html'
      const ext=file.split('.').pop().toLowerCase()
      if(!tree.has(file)||!Object.hasOwn(mime,ext)||req.isNavigationRequest()&&file!==screen.file)return abort()
      return request.fulfill({status:200,contentType:mime[ext],body:read(file)})
    },
    async mount(tab,screen){
      // Stable displayed time across commits. Leave rendering timers running.
      await tab.clock.setFixedTime(new Date('2025-01-01T12:00:00Z'))
      const target=origin+'/'+screen.file.split('/').map(encodeURIComponent).join('/')
      const response=await tab.goto(target,{waitUntil:'load'})
      if(!response?.ok()||tab.url()!==target)throw Error('Missing screen or redirect')
    }
  }
}

export async function recordUI(root,options){
  if(!options.out||!root)throw Error('Supply a checkout and a new local directory with --out.')
  const dest=path.resolve(options.out),dir=path.join(dest,'screens')
  if(existsSync(dest))throw Error('Choose a new output directory.')
  const book=options.input?JSON.parse(readFileSync(options.input,'utf8')):repositoryBook(root,Number(options.limit||18),!!options.adapter)
  buildEditions(book)
  const prepare=options.adapter?(await import(pathToFileURL(path.resolve(options.adapter)))).prepare:staticRenderer
  if(typeof prepare!=='function')throw Error('Renderer must export prepare.')
  const require=createRequire(path.join(process.cwd(),'package.json'))
  let chromium
  try{({chromium}=require('playwright'))}catch{
    try{({chromium}=require('playwright-core'))}catch{throw Error('Install Playwright and Chromium to record interfaces. See docs/recording.md.')}
  }
  const browser=await chromium.launch({executablePath:process.env.AVIATOR_CHROMIUM||undefined})
  try{
    mkdirSync(dest,{recursive:true})
    const manifest=await recordBook({book,browser,dir,prepare:async({frame,pages})=>{
      const snapshot=gitTree(root,frame.head)
      for(const s of pages)if(s.blob!==snapshot.tree.get(s.file))throw Error('Route tree mismatch at '+frame.head)
      return prepare({...snapshot,frame,pages})
    }})
    const result=attachRecordings(book,manifest,name=>readFileSync(path.join(dir,name)))
    writeFileSync(path.join(dest,'history.json'),JSON.stringify(book,null,2)+'\n',{flag:'wx'})
    return buildEditions(result.book)
  }finally{await browser.close()}
}
