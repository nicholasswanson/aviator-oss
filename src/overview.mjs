import path from 'node:path'
import {digest,reachable,testFile} from './source.mjs'

const words=s=>s.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[-_\/.]+/g,' ').trim()
const unique=xs=>[...new Set(xs)]
const clean=s=>words((s||'').replace(/<[^>]*>|\{[^}]*\}/g,'').replace(/\s+/g,' ')).trim().slice(0,84)
const fallback=s=>clean(s).replace(/^./,c=>c.toUpperCase())
const families=[
  ['access','Access your account',/sign ?in|log ?in|sign ?up|register|password|authenticate|onboarding|verification/],
  ['preferences','Manage your preferences',/settings|account|profile|preferences|notifications|security|members|permissions/],
  ['help','Find help',/support|help|faq|documentation|troubleshooting/],
  ['stories','Read stories and research',/articles?|stories|blog|news|insights|research|editorial/],
  ['checkout','Complete a purchase',/checkout|carts?|basket|payment|shipping|purchase/],
  ['orders','Manage orders',/orders?|refunds?|returns?|delivery/],
  ['money','Manage money',/transfers?|payments?|transactions?|balances?|deposits?|withdrawals?|payouts?/],
  ['billing','Manage billing',/billing|invoices?|subscriptions?|pricing|plans/],
  ['commitment','Manage bookings',/bookings|reservations|my appointments/],
  ['schedule','Reserve a place',/reservations?|availability|appointments?|booking[s]?|reserve|book|check ?in/],
  ['pipeline','Track opportunities',/pipeline|applications?|interested|applied|candidates?|opportunities|interviews?/],
  ['employers','Explore employers',/companies|employers|recruiters/],
  ['inbox','Review incoming items',/inbox|messages?|notifications?|triage|feed|requests?/],
  ['saved','Return to saved items',/saved|bookmarks?|favorites?|wishlist|watchlist|collections?|reading list/],
  ['browse','Find and compare options',/search|browse|directory|discover|listings?|catalog|products?|explore|results|compare/],
  ['forecast','Explore possible outcomes',/simulate|simulator|prediction|predictor|predictions|forecast|projections?|scenarios?|survival/],
  ['performance','Understand performance',/analytics|statistics|reports?|trends|metrics|performance|rankings?|standings|scores?|insights|index|table|points|charts?/],
  ['work','Coordinate work',/projects?|tasks?|boards?|milestones?|tickets?|workflows?|assignments?/],
  ['calendar','Explore the schedule',/events?|schedules?|calendar|itinerary|shifts?/],
  ['queue','Prioritize incoming work',/queue|backlog/],
  ['fulfillment','Prepare orders for shipment',/picking|pick|packing|stock|shortage|restock/],
  ['shipping','Send and track shipments',/dispatch|shipment|shipments|tracking|ship/],
]
function suggest(s){
  const t=' '+words(s).toLowerCase().replace(/[^\p{Letter}0-9]+/gu,' ')+' '
  return families.find(([, ,re])=>new RegExp(' (?:'+re.source+') ').test(t))
}
const dynamic=x=>!x||/^(index|home|page|app|layout|main|view|default|screen|index page)$/i.test(x)||/^[\[:@(*]/.test(x)
const safeTitle=t=>t&&/[a-zA-Z\p{Letter}]/u.test(t)&&!/[{}<>]/.test(t)&&t.length<86
function titleFrom(text){
  const m=text.match(/<h1\b[^>]*>([^<>{}]{2,85})<|(?:\btitle\s*:\s*['"]|<title>)([^<>{}'"\n]{2,85})['"<]|\b(?:export\s+default\s+)?function\s+([A-Z]\w{1,55})(?:Screen|View|Page)\s*\(/)
  return m?clean(m[1]||m[2]||m[3]).split(/ [·|] /)[0]:''
}
export function overview(files,p){
  const rows=[],seen=new Set(),routes=[...p.routes]
  for(const [file,t] of files){
    if(testFile(file)||p.routes.some(r=>r.file===file))continue
    const html=/\.html?$/.test(file)
    if(html||/(?:^|\/)(?:screens|views|routes)\/[^/]*\.(?:[jt]sx?|vue|svelte)$|(?:Page|Screen|View)\.[jt]sx?$/.test(file))
      routes.push({file,url:html?'/'+file.replace(/index\.html?$/,''):null,name:path.basename(file).split('.')[0].replace(/(Page|Screen|View)$/,'')})
    if(/\.[jt]sx?$/.test(file))for(const m of t.matchAll(/(?:<Route\b[^>]{0,260}?\bpath\s*=|\bpath\s*:)\s*['"](\/[a-zA-Z0-9/:._*-]*)['"]/g))
      routes.push({file,url:m[1],name:m[1].split('/').at(-1),line:t.slice(0,m.index).split('\n').length})
  }
  function add(r,label,fragment,line){
    const {file,url}=r
    const id='surface-'+digest((url??file)+(fragment?'#'+label:'')+(seen.has(url??file)?'@'+file:''))
    if(rows.some(x=>x.id===id))return
    if(!fragment)seen.add(url??file)
    const near=[...reachable(p,file,2)].slice(0,80)
    if(/\.html?$/.test(file))for(const link of files.get(file).matchAll(/<(?:script|link)\b[^>]*(?:src|href)=["']([^"']+)["']/gi)){
      const target=path.posix.join(path.posix.dirname(file),link[1])
      if(files.has(target))near.push(...reachable(p,target,2))
    }
    const anchor=label&&files.get(file).indexOf(label)
    const name=safeTitle(label)?label:fallback(r.name)||'Home'
    const parts=(url||r.name).split('/').filter(x=>!dynamic(x))
    const origin=parts[0]?.replace(/\.html?$/,'')||''
    const seed=fragment?name:[...parts,name].join(' ')
    const context=near.slice(0,4).map(f=>files.get(f)).join(' ').slice(0,30000)
    const local=words(files.get(file).match(/function\s+([A-Z]\w+)/)?.[1]||'')
    let family=suggest(fragment?name:origin)||suggest(seed)||suggest(local)
    if(!fragment&&/\b(classes|sessions?)\b/i.test(context)&&/schedule/i.test(local))family=['schedule-browse','Find a class']
    const signal=name.match(/\b(picking|dispatch|shipment|shipments|shortage)\b/i)
    if(signal)family=suggest(signal[1])
    const localUI=near.slice(0,2).map(f=>files.get(f)).join(' ')
    if(/(?:reports?|stories|editorial|bulletin)\b/i.test(seed)&&/approve|submit|publish|review/i.test(localUI)){
      if(/approve/i.test(localUI)&&/feedback|correction|requestChanges/i.test(localUI))family=['review','Review and approve submissions']
      else if(/publish|bulletin/i.test(name))family=['publish','Reach readers with published work']
      else if(/report|story/i.test(name)&&/revise|submit|source/i.test(localUI))family=['submit','Submit and revise a report']
      else family=null
    }
    const questions=[]
    const ask=(re,question)=>{if(re.test(context))questions.push(question)}
    ask(/waitlist/i,'When a session fills, can people distinguish joining a waitlist from confirming a place?')
    ask(/(?:cancel|remove) (?:booking|reservation)|keep my booking/i,'Does abandoning cancellation preserve the original reservation?')
    ask(/no (?:classes|sessions|results|items|matches)\b/i,'Can someone recover when a filter returns nothing?')
    if(family?.[0]==='submit'&&/source/i.test(context))questions.push('Can a report enter review if the source is missing?')
    if(family?.[0]==='review')questions.push('Does a correction request require feedback and prevent premature publication?')
    if(family?.[0]==='publish')questions.push('Is publication limited to approved work? What private data might a reader see?')
    if(family?.[0]==='fulfillment')ask(/stock|shortage/i,'Can work resume after a shortage without losing partial progress?')
    if(family?.[0]==='shipping')ask(/tracking (?:reference|number)/i,'Is dispatch blocked if the tracking reference is missing?')
    if(family?.[0]==='queue')ask(/(?:on hold|held)\b/i,'Can someone distinguish held work from items ready for the next step?')
    ask(/undo/i,'Does undo reverse background work as well as the visible change?')
    ask(/\b(?:retry|try again)\b/i,'Could a retry create duplicate work?')
    ask(/\b(?:empty|unavailable|not found)\b/i,'Can someone recover when the requested item is unavailable?')
    const root=dynamic(origin)?name:origin
    const real=!dynamic(root)&&!/^(\[.*\]|new|edit|details?|list|show)$/i.test(root)
    rows.push({id,file,url,name,line:line||r.line||(anchor>0?files.get(file).slice(0,anchor).split('\n').length:1),
      files:unique(near),questions,origin:real?clean(root):'',family:family?.slice(0,2),fragment:!!fragment})
  }
  for(const r of routes){
    const text=files.get(r.file)||''
    const name=r.line?'':titleFrom(text)
    const sections=[...text.matchAll(/<(?:h2|h1|legend)\b[^>]*>\s*([^<>{}\n]{2,70})\s*</gi)]
    const single=routes.length<=2||/\.html?$/.test(r.file)
    if(!single||sections.length<2||r.url!=='/')add(r,name)
    if(single&&sections.length>=2)for(const m of sections){
      if(clean(m[1])===name&&/<h1/i.test(m[0]))continue
      add(r,clean(m[1]),true,text.slice(0,m.index).split('\n').length)
    }
  }
  if(!rows.length){
    for(const file of unique(p.controls.map(c=>c.file)).slice(0,120)){
      const name=path.basename(file).split('.')[0]
      add({file,name,url:null},titleFrom(files.get(file)))
    }
  }
  const groups=new Map(),uncertain=[]
  for(const row of rows){
    let choice=row.family
    if(!choice&&row.origin&&!/^reports?$/i.test(row.origin)){
      const noun=row.origin.toLowerCase()
      if(rows.some(other=>other!==row&&other.origin===row.origin)||/s$/.test(noun)||/^(find|manage|organize|track|review|book|create|plan|explore|compare|schedule|request|return|reserve|join|submit|choose|follow|view|see|check|add|send) /i.test(noun)){
        choice=['topic-'+digest(noun),/^(find|manage|organize|track|review|book|create|plan|explore|compare|schedule|request|return|reserve|join|submit|choose|follow|view|see|check|add|send) /i.test(noun)?fallback(row.origin):'Explore '+noun]
      }
    }
    if(!choice){uncertain.push(row.id);continue}
    const [id,name]=choice
    if(!groups.has(id))groups.set(id,{id,name,surfaces:[],questions:[],kind:'suggested'})
    groups.get(id).questions=unique([...groups.get(id).questions,...row.questions])
    groups.get(id).surfaces.push(row.id)
  }
  const areas=[...groups.values()].sort((a,b)=>b.surfaces.length-a.surfaces.length||a.name.localeCompare(b.name))
  const surfaces=rows.map(({family,origin,...value})=>value)
  const ui=[...files.keys()].filter(file=>!testFile(file)&&/(?:^|\/)(components?|ui|design[-_]?system|styles?|tokens|theme)\/|\.s?css$|\.stories\.|(?:theme|tokens)\./i.test(file))
  return {version:2,areas,surfaces,uncertain,ui,stamps:Object.fromEntries(Array.from(files,([f,b])=>[f,digest(b)]))}
}
