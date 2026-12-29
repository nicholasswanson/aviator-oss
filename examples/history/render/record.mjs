// Run in a disposable environment with a local clone of dubinc/dub.link.
import {resolve,join} from 'node:path'
import {existsSync,readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import sharp from 'sharp'
import {publicBook} from '../build.mjs'
import {recordBook,attachRecordings} from '../../../src/recordings.mjs'
import {gitTree} from '../../../src/record-ui.mjs'
import {prepare} from './dub.mjs'

const [, ,checkout,out]=process.argv
if(!checkout||!out||existsSync(out))throw Error('Usage: node record.mjs /path/to/dub /path/to/new-captures')
const book=publicBook(),dir=resolve(out)
const browser=await chromium.launch({executablePath:process.env.AVIATOR_CHROMIUM||undefined})
try{
  const manifest=await recordBook({book,browser,dir,strict:true,
    encode:png=>sharp(png).webp({quality:92,smartSubsample:true}).toBuffer(),
    prepare:async({frame,pages})=>{
      const snapshot=gitTree(resolve(checkout),frame.head)
      for(const s of pages)if(s.blob!==snapshot.tree.get(s.file))throw Error('Unexpected route blob at '+frame.head)
      return prepare({...snapshot,frame,pages})
    }
  })
  attachRecordings(book,manifest,name=>readFileSync(join(dir,name)))
}finally{await browser.close()}
