import { readFileSync, statSync, readdirSync, realpathSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'

export const digest = s => createHash('sha256').update(s).digest('hex').slice(0, 20)
export const testFile = s => /(^|\/)(__tests__|test|tests|e2e|spec|specs)\/|[.](spec|test)[.]|(^|\/)test_/i.test(s)
const omit = new Set(['build','coverage','dist','out','vendor','node_modules','target','fixtures','generated','__snapshots__','bower_components','public'])
const source = /\.(?:[mc]?[tj]sx?|vue|svelte|py|css|scss|html?)$/i
const many = 5000, maxSize = 600000, maxTotal = 80e6

// Never import the target application or follow its symlinks.
export function readSources(dir) {
  const root = realpathSync(dir), files = new Map(), skipped = []
  let bytes = 0
  function visit(folder) {
    for (const entry of readdirSync(path.join(root, folder), {withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) {
      if (entry.name.startsWith('.') || omit.has(entry.name) || entry.isSymbolicLink()) continue
      const file = path.posix.join(folder, entry.name)
      if (entry.isDirectory()) { visit(file); continue }
      if (!entry.isFile() || !source.test(file) || /\.min\.|\.d\.ts$/.test(file)) continue
      const name = path.join(root, file), size = statSync(name).size
      if (size > maxSize || bytes + size > maxTotal || files.size >= many) { skipped.push(file); continue }
      const body = readFileSync(name,'utf8')
      bytes += size
      files.set(file,body)
    }
  }
  visit('')
  return {files,skipped}
}

export function git(root, ...args) {
  return execFileSync('git',['-C',root,'-c','core.fsmonitor=false','--no-pager',...args],
    {encoding:'utf8',timeout:12000,maxBuffer:16e6,stdio:['ignore','pipe','pipe']}).trimEnd()
}

export function gitInfo(dir) {
  try {
    if (realpathSync(git(dir,'rev-parse','--show-toplevel')) !== realpathSync(dir)) return null
    const [head,committedAt,parents='']=git(dir,'log','-1','--format=%H%n%cI%n%P').split('\n')
    return {head,committedAt,parents:parents.split(' ').filter(Boolean),branch:git(dir,'branch','--show-current') || 'detached'}
  } catch {return null}
}

const words = str => str.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[-_]+/g,' ').replace(/^\w/,c=>c.toUpperCase())
function routing(file) {
  const app = file.match(/(?:^|\/)app\/(.*?)page\.[tj]sx?$/)
  if (app && (!app[1] || app[1].endsWith('/'))) return '/'+app[1].split('/').filter(x=>x && !/^\(.*\)$|^@/.test(x)).join('/')
  const legacy = file.match(/(?:^|\/)pages\/(?!api\/|_)(.*?)\.[tj]sx?$/)
  if (legacy) return '/'+legacy[1].replace(/(^|\/)index$/,'')
  return null
}

export function resolveFile(files,file,item) {
  if (!item.startsWith('.') && !item.startsWith('@/')) return null
  const candidates = item.startsWith('@/') ? [item.slice(2),'src/'+item.slice(2)] : [path.posix.join(path.posix.dirname(file),item)]
  for (const p of candidates) for (const ext of ['', '.tsx','.ts','.jsx','.js','.mjs','/index.tsx','/index.ts','/index.js','/index.jsx']) {
    if (files.has(p+ext)) return p+ext
  }
  return null
}
export function indexSources(files) {
  const routes=[], imports={}, controls=[]
  for (const [file,body] of files) {
    const local = new Set()
    for (const m of body.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\(\s*)['"]([^'"]+)['"]/g)) {
      const id = resolveFile(files,file,m[1])
      if (id && id!==file) local.add(id)
    }
    imports[file]=[...local]
    if (testFile(file)) continue
    const url=routing(file)
    if (url!==null) routes.push({file,url,name:words(url.split('/').at(-1)||'Home')})
    if (!/\.(?:tsx|jsx|vue|svelte|html?)$/.test(file)) continue
    const lines=body.split('\n')
    for (let i=0;i<lines.length;i++) {
      const l=lines[i]
      if (/^\s*(\/\/|\/\*|\*)/.test(l)) continue
      const add=(kind,label,destination)=> {
        if (!label || label.length>75 || /[<>{}\r\n]/.test(label)) return
        controls.push({file,line:i+1,kind,label:destination?label:words(label.trim()),destination})
      }
      for (const m of l.matchAll(/(?:\bhref\s*=\s*[{]?\s*|(?:router\.(?:push|replace)|redirect)\(\s*)["'](\/(?!\/)[^"']*)["']/g)) {
        if(!/\.(?:json|csv|gz|pdf|png|svg|jpe?g)(?:$|[?#])/i.test(m[1]) && !m[1].endsWith('-')) add('navigation',m[1],m[1].split(/[?#]/)[0])
      }
      for (const m of l.matchAll(/\b(onClick|onChange|onSubmit|onSelect|onBack|onOpen|onClose)\s*=\s*\{(?:\s*(?:\([^)]*\)|\w+)\s*=>\s*[{]?\s*)?([a-zA-Z_$][\w$]*)/g)) {
        if (!/^(?:e|ev|event|props|if|async|const|var|let|true|false|void|return|window)$/.test(m[2])) add('handler',m[2])
      }
      for (const m of l.matchAll(/<(?:button|input|select|textarea|a)\b[^>]{0,320}?\baria-label=["']([^"']{1,70})["']/g)) add('control',m[1])
    }
  }
  return {routes, imports, controls}
}

export function reachable(index,entry,depth=2) {
  const visited=new Set([entry])
  let level=[entry]
  for (let i=0;i<depth;i++) {
    const next=[]
    for (const v of level) for (const f of index.imports[v]??[]) if(!visited.has(f)){visited.add(f);next.push(f)}
    level=next
  }
  return visited
}

// A starting point for an unannotated repo. Handler names are leads, not claims about the destination.
export function draft(index,files) {
  const pages=index.routes.length?index.routes:[...new Set(index.controls.map(c=>c.file))].slice(0,100).map(file=>({file,name:path.basename(file),url:null}))
  const states={},steps={},journeys=[],ids=new Map(),byUrl=new Map()
  for(const p of pages){
    const duplicate=p.url&&byUrl.has(p.url)
    const id='state-'+digest(duplicate?p.file:p.url??p.file)
    states[id]=p.name; ids.set(p.file,id)
    if(p.url) byUrl.set(p.url,duplicate?null:id)
  }
  for(const p of pages) {
    const seen=new Set(), from=ids.get(p.file), near=reachable(index,p.file)
    for(const control of index.controls.filter(c=>near.has(c.file))) {
      const label=control.label, to=byUrl.get(control.destination)
      if (seen.has(label)||seen.size>=12) continue
      seen.add(label)
      const id='step-'+digest(from+'|'+control.kind+'|'+label)
      steps[id]={name:label,from,to:to??null,refs:[{file:control.file,line:control.line}],reading:to?'Source names this destination.':'A control or handler is present. Its outcome is unverified.',question:'What changes for the user after this action?',scenario:'Open '+(p.url||p.name)+' and exercise this action with a safe fixture.'}
      journeys.push({id:'route-'+id,name:p.name+' · '+label,path:[id],route:p.url})
    }
    if (!seen.size) {
      const id='visit-'+from
      steps[id]={name:'Enter '+p.name,from,to:null,refs:[{file:p.file,line:1}],reading:'Page entry identified from source. No interaction has been traced.',question:'What can someone do here?'}
      journeys.push({id:'route-'+id,name:p.name,path:[id],route:p.url})
    }
  }
  if(!journeys.length) throw new Error('No supported routes or controls found. Provide a journey profile for this source tree.')
  return {states,steps,journeys,generated:true}
}
