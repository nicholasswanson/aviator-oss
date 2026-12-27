import {readFileSync,existsSync,renameSync,writeFileSync,mkdirSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import path from 'node:path'
import {validateReading} from './period.mjs'
import {gitInfo} from './source.mjs'
import {mappingBrief,key,model,folder} from './workspace.mjs'
import {prepareRun,inspectRun} from './runner.mjs'

function proposals(p,input){
  if(input.version!==1||input.project!==p.name||input.revision!==p.head||!Array.isArray(input.goals)||input.goals.length>50)throw Error('Incorrect map proposal for this project or revision.')
  const items=input.goals.map(d=>model.definition(d,p,d.id,'proposed'))
  if(!items.length||new Set(items.map(d=>d.id)).size!==items.length)throw Error('Give each goal a unique ID and at least one source.')
  return {items,reading:validateReading(input,p,items)}
}
export function applyMap(root,p,file){
  if(file){
    const {items,reading}=proposals(p,JSON.parse(readFileSync(file,'utf8')))
    p.overview.proposals=items
    p.reading=reading
    return
  }
  const target=path.join(folder(root),'map.json')
  if(!existsSync(target))return
  const saved=JSON.parse(readFileSync(target,'utf8'))
  if(saved.version!==1||saved.project!==p.name||!Array.isArray(saved.items))throw Error('Unsupported saved map.')
  p.overview.proposals=saved.items
  p.reading=saved.reading||null
}
export function storeMap(root,p,input){
  const dir=folder(root),{items,reading}=proposals(p,input)
  mkdirSync(dir,{recursive:true,mode:0o700})
  const file=path.join(dir,'map.json')
  const saved={version:1,project:p.name,revision:p.head,items,reading}
  if(existsSync(file))writeFileSync(path.join(dir,key('earlier')+'.json'),readFileSync(file),{mode:0o600,flag:'wx'})
  const temp=path.join(dir,key('proposal')+'.json')
  writeFileSync(temp,JSON.stringify(saved,null,2)+'\n',{mode:0o600,flag:'wx'})
  renameSync(temp,file)
  return input
}

// Explicit invocation only. The map command is separate from source scanning.
export function mapWithAgent(root,p,preset){
  if(!preset.command||!path.isAbsolute(preset.command))throw Error('Specify --input proposal.json or a trusted --agent /absolute/path command.')
  if(p.dirty.length||!p.checkout||p.head!==gitInfo(root)?.head)throw Error('Map a clean local Git revision.')
  const run=prepareRun({root,runId:key('map'),base:p.head})
  console.error('Mapping in '+run.worktree)
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^GIT_/i.test(k)))
  env.PWD=run.worktree
  const result=spawnSync(preset.command,preset.args,{cwd:run.worktree,env,shell:false,input:mappingBrief(p),encoding:'utf8',timeout:600000,maxBuffer:2000000,stdio:['pipe','pipe','ignore']})
  if(result.error||result.status!==0)throw Error('Mapping command failed. Existing map retained.')
  const check=inspectRun({root,runId:run.runId,base:p.head})
  if(check.dirty||check.head!==p.head||gitInfo(root)?.head!==p.head)throw Error('The checkout changed during interpretation. Existing map retained.')
  let value
  try{value=JSON.parse(result.stdout.trim().replace(/^```(?:json)?\s*|\s*```$/g,''))}
  catch{throw Error('Expected a JSON map on standard output. Existing map retained.')}
  return storeMap(root,p,value)
}
