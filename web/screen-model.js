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

// Illustrations are opt-in per known route. No guesses from a filename, a
// matching word in another product, an adjacent PR or a folder's members page.
export function exampleScreen(repo,route){
  if(repo!=='dubinc/dub.link'||!route?.startsWith('/'))return ''
  return ({
    '/[slug]/links/folders':'folders',
    '/[slug]/links':'links',
    '/[slug]/links/tags':'tags',
    '/[slug]/links/folders/[folderId]/members':'folder-members',
    '/[slug]/settings/members':'members',
    '/[slug]/links/analytics':'clicks',
    '/[slug]/program/analytics':'revenue',
    '/[slug]/settings/billing':'billing',
    '/[slug]/settings/billing/upgrade':'plans',
    '/onboarding/plan':'plans',
    '/onboarding/products':'products',
    '/login':'login','/register':'register'
  })[route]||''
}

export function surfaceNode(n){
  return n?.page?n:n?.parent?.page?n.parent:null
}

export function screenKey(project,page){
  return JSON.stringify([project.id,project.head||'',page.id])
}

export function screenSize(width,height){
  const w=Math.min(width-32,620)
  const h=Math.min(408,Math.max(205,height-(width<=900?298:271)))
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
