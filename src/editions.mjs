import {editionAt} from '../web/editions.js'
import {programModel} from '../web/programs.js'
import {validateReading} from './period.mjs'

const sha=/^[0-9a-f]{40}$/
const assert=(ok,msg)=>{if(!ok)throw Error(msg)}
const safePath=s=>typeof s==='string'&&!s.startsWith('/')&&!s.split('/').some(part=>part==='.'||part==='..')&&!/[\\?#\x00-\x1f]/.test(s)

export function buildEditions(book){
  const M=programModel(),seen=new Set(),routes=new Map()
  if(book.hub)assert(book.productAreas.some(a=>a.id===book.hub),"Unknown central area.")
  assert(book.version===1&&/^[a-z][\w-]{0,79}$/.test(book.id)&&(book.localHistory===true&&book.repo===''||/^[\w.-]+\/[\w.-]+$/.test(book.repo)&&safePath(book.repo)),'Invalid edition project.')
  assert(safePath(book.root)&&safePath(book.routes)&&book.frames.length>=(book.explored&&book.localHistory?1:2)&&book.frames.length<=100,'Expected 2–100 checkpoints.')
  let last='',p
  for(const [i,f] of book.frames.entries()){
    if(f.pull!=null)assert(Number.isSafeInteger(f.pull)&&f.pull>0,"Invalid pull request number.")
    assert(sha.test(f.head)&&!seen.has(f.head)&&Number.isFinite(Date.parse(f.time))&&f.time.endsWith('Z')&&(!last||Date.parse(f.time)>Date.parse(last)||book.localHistory&&f.time===last),'Check commit order and UTC times.')
    seen.add(f.head);last=f.time
    for(const [key,hash] of Object.entries(f.pages)){
      assert(safePath(key)&&(hash===null?routes.has(key):sha.test(hash)),'Unknown removal or invalid route.')
      if(hash===null)routes.delete(key)
      else routes.set(key,hash)
    }
    assert((book.localHistory||Object.keys(f.evidence).length)&&routes.size<=5000,'Missing historical evidence or too many routes.')
    for(const [key,hash] of Object.entries(f.evidence)){
      assert(safePath(key)&&sha.test(hash),'Invalid evidence path or blob.')
      if(key.startsWith(book.routes)&&key.endsWith('/page.tsx'))assert(routes.get(key.slice(book.routes.length))===hash,'Conflicting route version.')
    }
    p=editionAt(book,i,M)
    const items=p.overview.proposals
    validateReading(p.reading,p,items)
    assert(f.also.every(key=>items.some(d=>d.id===key)),'Unknown affected workflow.')
    assert(new Set(p.reading.productAreas.flatMap(a=>a.goals)).size===items.length,'Missing product area.')
    for(const c of p.customers)for(const event of c.events)assert(items.some(d=>d.id===event.goal),'Customer event lacks a workflow at this date.')
  }
  for(const c of book.customers)for(const [i,e] of c.events.entries()){
    assert(/^[\w-]+$/.test(c.id)&&/^\d{4}-\d\d-\d\d$/.test(e.date)&&(!i||e.date>=c.events[i-1].date)&&e.date<=last.slice(0,10),'Check synthetic customer chronology.')
  }
  return {...p,editions:book}
}
