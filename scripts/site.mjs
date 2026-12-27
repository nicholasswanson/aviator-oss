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
config.projects[0].preview='./coast/'
mkdirSync(path.join(dest,'coast'),{recursive:true})
for(const file of ['index.html','round.html','shelf.html','style.css','notebook.js','deck.mjs']){
  copyFileSync(path.join(dir,'examples/coast',file),path.join(dest,'coast',file))
}
const file=path.join(dir,'dist','demo-settings.json')
writeFileSync(file,JSON.stringify(config))
execFileSync(process.execPath,[path.join(dir,'cli.mjs'),'export','-w',file,'-o',path.join(dest,'index.html')],{stdio:'inherit'})
