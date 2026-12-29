// The checkout supplies route and file identity, never executable HTML.
// An external app needs a specific URL chosen by the operator for this revision.
export function screenURL(raw,mapOrigin){
  try{
    const u=new URL(raw)
    if(u.origin===mapOrigin||u.username||u.password)return null
    const local=['localhost','127.0.0.1','[::1]'].includes(u.hostname)
    if(u.protocol!=='https:'&&!(local&&u.protocol==='http:'))return null
    const path=decodeURIComponent(u.pathname)
    if(/[\[\]{}*]|(^|\/):[\w-]+/.test(path))return null
    return u
  }catch{return null}
}

export function bundledScreen(project,page){
  const routes={coast:['/','/round.html','/shelf.html'],florist:['/']}
  const id=project.id
  if(!Object.hasOwn(routes,id)||project.preview!=='./'+id+'/'||!routes[id].includes(page.url))return ''
  return './'+id+page.url
}

// Bind a screen across route-group refactors, without inferring identity
// from a label or an adjacent workflow.
export function matchScreen(screens,prior){
  const matches=screens.filter(n=>n.page.url===prior.page.url)
  const route=matches.filter(n=>n.goals.includes(prior.preferredGoal||prior.goals[0]))
  if(route.length)return route.find(n=>n.page.file===prior.page.file)||(route.length===1?route[0]:null)
  // One page can serve two workflows, one of which started later. Follow
  // the exact recorded page if it already existed in only one other place.
  const same=matches.filter(n=>n.page.file===prior.page.file&&n.page.capture)
  return same.length===1?same[0]:null
}

export function captureSource(capture,mode){
  const name=capture?.[mode]
  return typeof name==='string'&&/^[0-9a-f]{64}\.(?:png|webp)$/.test(name)?'./screens/'+name:''
}

// A gap is unknown. Never replay the nearest snapshot or count the first
// frame after a gap as a visual improvement.
export function screenHistory(book,page,mode,variant){
  if(!book||!page?.url)return null
  const rows=book.frames.map(f=>{
    const matches=f.screens?.filter(r=>r.head===f.head&&r.route===page.url)||[]
    const row=matches.find(r=>r.file===page.file)||(matches.length===1?matches[0]:null)
    return variant?row?.variants?.find(v=>v.key===variant):row
  })
  const shots=rows.map(row=>captureSource(row,mode))
  if(!shots.some(Boolean))return null
  const ids=new Set()
  const labels=shots.map((src,i)=>{
    if(!src)return 'No capture'
    if(!shots[i-1])return 'First capture'+(i?' after a gap':'')
    if(src===shots[i-1]||book.explored&&rows[i]?.[mode+'Noise']&&rows[i]?.key===rows[i-1]?.key)return 'Same screen'
    if(book.explored&&rows[i]?.[mode+'Unclear'])return 'Moving content · comparison unavailable'
    ids.add(i)
    return 'Screen changed'
  })
  return {shots,ids,labels,mode}
}

export function surfaceNode(n){
  return n?.page?n:n?.parent?.page?n.parent:null
}

export function screenKey(project,page){
  return JSON.stringify([project.id,project.head||'',page.id])
}

export function screenSize(width,height){
  const w=Math.min(width-32,758)
  const h=Math.min(562,Math.max(205,height-(width<=900?298:271)))
  return {w,h}
}

export function screenGeometry(node,ratio,width,height){
  // A board sits below the same screen ↔ source pair at every magnification.
  const scale=ratio
  const peer=node.children.length===1?node.children[0]:null
  const mid=peer?(node.sx+peer.sx)/2:node.sx
  const {w,h}=screenSize(width,height)
  return {w,h,scale,left:mid-w*scale/2,top:node.sy+61*scale}
}
