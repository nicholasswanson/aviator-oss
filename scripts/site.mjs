import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const dir=fileURLToPath(new URL('..',import.meta.url))
const dest=path.join(dir,'dist','public')
const config=JSON.parse(readFileSync(path.join(dir,'examples/demo.json'),'utf8'))
for(const project of config.projects){
  for(const field of ['root','proposal','profile','example','period'])if(project[field])project[field]=path.resolve(dir,'examples',project[field])
}
const examples={
  coast:['index.html','round.html','shelf.html','style.css','notebook.js','deck.mjs'],
  florist:['index.html','src/bench.mjs','src/orders.mjs','src/stock.mjs']
}
for(const [id,files] of Object.entries(examples)){
  config.projects.find(p=>p.id===id).preview='./'+id+'/'
  for(const file of files){
    mkdirSync(path.dirname(path.join(dest,id,file)),{recursive:true})
    copyFileSync(path.join(dir,'examples',id,file),path.join(dest,id,file))
  }
}
// Lead the hosted walkthrough with the two journeys and shared inventory.
config.projects.sort((a,b)=>Number(b.id==='florist')-Number(a.id==='florist'))
const file=path.join(dir,'dist','demo-settings.json')
writeFileSync(file,JSON.stringify(config))
execFileSync(process.execPath,[path.join(dir,'cli.mjs'),'export','-w',file,'-o',path.join(dest,'index.html')],{stdio:'inherit'})
