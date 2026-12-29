import {attachRecordings} from '../src/recordings.mjs'
import {publicBook} from '../examples/history/build.mjs'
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
// Keep the earlier examples available after the historical map.
config.projects.sort((a,b)=>Number(b.id==='florist')-Number(a.id==='florist'))
const captures=path.join(dir,'examples/history/screens')
const manifest=JSON.parse(readFileSync(path.join(captures,'index.json'),'utf8'))
const {book,assets}=attachRecordings(publicBook(),manifest,name=>readFileSync(path.join(captures,name)))
mkdirSync(path.join(dest,'screens'),{recursive:true})
for(const [name,bytes] of assets)writeFileSync(path.join(dest,'screens',name),bytes)
const historical=path.join(dir,'dist','editions.json')
writeFileSync(historical,JSON.stringify(book))
config.projects.unshift({editions:historical})
for(const file of ['index.html','app.js','style.css','customers.json','model.mjs']){
  const output=path.join(dest,'lifecycle',file)
  mkdirSync(path.dirname(output),{recursive:true})
  copyFileSync(path.join(dir,'examples','lifecycle',file),output)
}
const file=path.join(dir,'dist','demo-settings.json')
writeFileSync(file,JSON.stringify(config))
execFileSync(process.execPath,[path.join(dir,'cli.mjs'),'export','-w',file,'-o',path.join(dest,'index.html')],{stdio:'inherit'})
