// Read only Git trees. No checkout, hooks or imports from the product.
// Usage: node scripts/checkpoints.mjs /path/to/repo history.json [new-file.json]
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {git} from '../src/source.mjs'
import {isDeepStrictEqual} from 'node:util'

export function captureCheckpoints(root,spec){
  const prefix=spec.root+spec.routes
  if(!prefix||!prefix.endsWith('/')||!/^[-.\w/]+$/.test(prefix)||prefix.includes('..')||prefix.startsWith('/'))throw Error('Set a relative source directory ending in /.')
  let previous=new Map(),prior=''
  const frames=spec.frames.map(frame=>{
    const {head}=frame
    if(!/^[a-f0-9]{40}$/.test(head))throw Error('A checkpoint needs a full commit.')
    const time=new Date(git(root,'log','-1','--format=%cI',head,'--')).toISOString().replace('.000Z','Z')
    if(time<=prior)throw Error('Order checkpoints by commit time.')
    prior=time
    const tree=new Map()
    for(const line of git(root,'ls-tree','-rz',head,'--',spec.root).split('\0')){
      if(!line)continue
      const tab=line.indexOf('\t'),[mode,type,sha]=line.slice(0,tab).split(' ')
      if(type==='blob'&&mode!=='120000')tree.set(line.slice(tab+1),sha)
    }
    const current=new Map([...tree].filter(([file])=>file.startsWith(prefix)&&file.endsWith('/page.tsx')).map(([file,h])=>[file.slice(prefix.length),h]))
    if(!current.size)throw Error('No page.tsx routes under '+prefix)
    const changes=[...new Set([...previous.keys(),...current.keys()])].filter(path=>previous.get(path)!==current.get(path))
    const pages=Object.fromEntries(changes.map(path=>[path,current.get(path)||null]))
    previous=current
    const touched=new Set(git(root,'diff-tree','--root','--no-commit-id','--no-renames','-m','-r','--name-only','-z',head,'--',spec.root).split('\0'))
    const evidence=Object.fromEntries(Object.keys(frame.evidence).map(path=>{
      const full=spec.root+path
      if(!tree.has(full)||!touched.has(full))throw Error(head+' lacks changed evidence for '+full)
      return [path,tree.get(full)]
    }))
    return {...frame,time,evidence,pages}
  })
  return {...spec,frames}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [root,source,out]=process.argv.slice(2)
  if(!root||!source)throw Error('Supply a Git checkout and a checkpoint manifest.')
  const input=JSON.parse(readFileSync(source,'utf8'))
  const actual=captureCheckpoints(root,input)
  if(out)writeFileSync(out,JSON.stringify(actual,null,2)+'\n',{flag:'wx'})
  else if(!isDeepStrictEqual(actual,input))throw Error('Captured metadata differs. Pass a new filename to inspect the changes.')
  console.log(actual.frames.length+' checkpoints '+(out?'captured':'matched'))
}
