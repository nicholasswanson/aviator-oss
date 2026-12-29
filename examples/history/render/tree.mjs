// Materialize just the regular source blobs under the allowlisted roots.
// No checkout, install hooks or project build scripts.
import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync,mkdirSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'

export function materialize({repository,tree}){
  const files=[...tree].filter(([file])=>
    /^(apps\/web|packages\/(ui|utils|tailwind-config|tsconfig))\//.test(file)&&
    !/(^|\/)(\(ee\)|ee|\.{1,2})(\/|$)/.test(file)&&
    /\.(?:[cm]?[jt]sx?|css|json)$/.test(file))
  const root=mkdtempSync(join(tmpdir(),'aviator-dub-'))
  const close=()=>rmSync(root,{recursive:true,force:true})
  try{
    const bytes=execFileSync('git',['-C',repository,'cat-file','--batch'],{
      input:files.map(([,hash])=>hash+'\n').join(''),maxBuffer:128e6,timeout:90000
    })
    let offset=0
    for(const [file,hash] of files){
      const end=bytes.indexOf(10,offset)
      const [sha,kind,count]=bytes.toString('ascii',offset,end).split(' ')
      const size=Number(count)
      if(sha!==hash||kind!=='blob'||!Number.isSafeInteger(size)||size<0||bytes[end+1+size]!==10)throw Error('Invalid blob for '+file)
      const path=join(root,file)
      mkdirSync(dirname(path),{recursive:true})
      writeFileSync(path,bytes.subarray(end+1,end+1+size),{flag:'wx'})
      offset=end+2+size
    }
    return {root,close}
  }catch(error){close();throw error}
}
