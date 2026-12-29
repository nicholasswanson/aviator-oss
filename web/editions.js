// Rehydrate one revision. No future pages, goal changes, branch reports or
// customer events participate in this calculation. Called at build time too.
export function editionAt(book,index,M){
  const frame=book.frames[index]
  const {id,name,repo,purpose,root,routes}=book
  const {head,time,goal,journey,also,summary,reason,question}=frame
  const pages=new Map()
  let delta
  for(let i=0;i<=index;i++){
    delta={added:[],removed:[],edited:[]}
    for(const [file,hash] of Object.entries(book.frames[i].pages)){
      if(!hash){pages.delete(file);delta.removed.push(file);continue}
      delta[pages.has(file)?'edited':'added'].push(file)
      pages.set(file,hash)
    }
  }
  const pathOf=key=>/\.html?$/i.test(key)?key.replace(/(^|\/)index\.html?$/i,'$1'):key.split('/').filter(v=>!/^\(.*\)$/.test(v)&&!/^page\.[jt]sx?$/.test(v)).join('/')
  const title=path=>path.split('/').reverse().find(v=>v&&!v.startsWith('['))?.replace(/\.html?$/i,'').replace(/-/g,' ').replace(/^./,c=>c.toUpperCase())||'Home'
  const stamps={},surfaces=[]
  const catalog=frame.catalog||[...pages].map(([key])=>({key,route:'/'+pathOf(key)}))
  for(const {key,route,label} of catalog){
    const hash=pages.get(key)
    const file=root+routes+key,path=route.slice(1)
    stamps[file]=hash
    const capture=frame.screens?.find(r=>r.head===head&&r.file===file&&r.blob===hash&&r.route===route)
    surfaces.push({...(capture?{capture}:{}),id:'page-'+encodeURIComponent(frame.catalog?JSON.stringify([route,key]):key),file,files:[file],line:1,url:route,name:label||title(path),questions:[]})
  }
  const files=Object.keys(frame.evidence).map(k=>root+k)
  for(const [key,hash] of Object.entries(frame.evidence))stamps[root+key]=hash
  const imports=Object.fromEntries(Object.keys(stamps).map(f=>[f,[]]))
  const scope='Selected Git checkpoints · '+catalog.length+' route entries. Product impact is inferred from code. Release and real usage are unverified.'
  const p={id,name,repo,head,purpose,scope,imports,dirty:[],journeys:[],steps:{},states:{},branch:'snapshot',layout:{},
    counts:{files:Object.keys(imports).length,routes:catalog.length,skipped:0},overview:{surfaces,stamps,areas:[],ui:files.filter(f=>f.includes('/ui/'))},
    changes:[{head,time,files,signal:'In code',note:summary}],edition:index,delta,
    period:{source:'snapshot',asOf:time,scope,partial:true,records:[{head,time,files,subject:frame.headline}]}}
  const spec=key=>Object.assign({},...book.changes.filter(([i,k])=>i<=index&&k===key).map(([,,edit])=>edit))
  const known=new Map()
  const matches=(url,pattern)=>book.localHistory&&pattern===''?true:pattern.endsWith('$')?url===pattern.slice(0,-1):url===pattern||url.startsWith(pattern+'/')
  const work=Object.entries(frame.goals||book.goals).filter(([,d])=>d.from<=index&&(!book.localHistory||pages.size||files.length)).map(([key,d])=>{
    const surfaces=p.overview.surfaces.filter(s=>d.paths.some(p=>matches(s.url.slice(1),p))).map(s=>s.id)
    const sources=[goal,...also].includes(key)?files:[]
    const item=M.definition({...d,...spec(key),surfaces,sources},p,key,'proposed')
    known.set(key,item)
    return item
  })
  p.overview.proposals=work
  p.also=also
  const productAreas=(frame.productAreas||book.productAreas).map(a=>({...a,goals:a.goals.filter(k=>known.has(k))})).filter(a=>a.goals.length)
  const journeys=book.journeys.filter(j=>j.from<=index).map(row=>{
    const {id,name,outcome,keys}={...row,...spec(row.id)}
    return {id,name,outcome,stages:keys.map(key=>({goal:key,label:known.get(key).topic}))}
  })
  const impact=book.localHistory?[]:[{id:'change',journey,goal,summary,refs:[head]}]
  const decisions=question?[{id:'question',journey,goal,question,reason,file:files[0]}]:[]
  p.reading={purpose,productAreas,journeys,impact,decisions,revision:head}
  p.customers=book.customers.map(c=>({id:c.id,name:c.name,events:c.events.filter(e=>e.date<=time.slice(0,10))})).filter(c=>c.events.length)
  return p
}
