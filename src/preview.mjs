import {graphModel,curvePoints,drawMap} from '../web/graph.js'

// Inline the very same geometry in the standalone viewer and the readable preview.
export const geometryScript = [graphModel,curvePoints,drawMap].join('\n\n')
const esc = value => String(value ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const join = (list, render) => list.map(render).join('')
const format = v => Math.round(v*10)/10

export function staticMap(project,journey){
  const step = project.steps[journey.focus || journey.path[0]]
  const {nodes,edges} = graphModel(project,journey,step,'product',{},null)
  const xy = new Map(nodes.map(n=>[n.key,{x:format(n.x*400),y:format(n.y*316)}]))
  const links = join(edges,e=>{
    const reverse = edges.some(o=>o.a===e.b && o.b===e.a)
    const points = curvePoints(xy.get(e.a),xy.get(e.b),reverse,34)
    const path = points.filter((_,i)=>i%2===0).map(([x,y])=>format(x)+','+format(y)).join(' ')
    const at=e.a===e.b?26:29
    const [x,y]=points[at], [px,py]=points[at-1]
    const angle = format(Math.atan2(y-py,x-px)*180/Math.PI)
    const color = e.active?'#2753dd':e.on?'#6685e9':'#bbc7d4'
    return '<polyline fill="none" stroke="'+color+'" stroke-width="'+(e.active?2.6:e.on?2:1.3)+'" points="'+path+'"/>'+
      '<path fill="'+color+'" transform="translate('+format(x)+' '+format(y)+') rotate('+angle+')" d="M5 0 -4 3.5 -4 -3.5Z"/>'
  })
  const labels = join(nodes,n=>{
    const {x,y}=xy.get(n.key)
    const label=n.label.length>19?n.label.slice(0,18)+'…':n.label
    const w=Math.min(134,Math.ceil(label.length*6.65)+12)
    const lx=Math.max(w/2+2,Math.min(398-w/2,x))
    return '<g><title>'+esc(n.label)+'</title>'+
      (n.active?'<circle cx="'+x+'" cy="'+y+'" r="19" fill="#e2e9ff"/>':'')+
      '<circle cx="'+x+'" cy="'+y+'" r="'+(n.active?12:n.on?9:6.5)+'" fill="'+(n.on?'#2d54d7':'#758598')+'" stroke="#f5f7fa" stroke-width="2.5"/>'+
      '<rect x="'+(lx-w/2)+'" y="'+(y+15)+'" width="'+w+'" height="20" rx="5" fill="'+(n.active?'#e4ebff':'#f5f7fa')+'"/>'+
      '<text x="'+lx+'" y="'+(y+29)+'" fill="'+(n.active?'#1c44c2':n.on?'#18232d':'#526170')+'" font-weight="'+(n.on?600:400)+'">'+esc(label)+'</text></g>'
  })
  return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+esc(project.name+' · '+journey.name)+'" width="400" height="316" viewBox="0 0 400 316" font-family="Arial, sans-serif" font-size="12.5" text-anchor="middle"><rect width="400" height="316" fill="#f5f7fa" rx="14"/>'+links+labels+'</svg>'
}

function describe(p,j){
  const t=p.steps[j.focus||j.path[0]]
  const result=t.evidence?.[0]
  return '<ol>'+join(j.path,id=>'<li>'+esc(p.steps[id].name)+'</li>')+'</ol>'+
    '<h3>'+esc(t.name)+'</h3><p>'+esc(t.reading||'Review the source for this action.')+'</p>'+
    (result?'<p class="meta">'+esc(result.current?result.method:'Earlier observation')+' · '+esc(result.result)+'</p>':'')+
    (t.question?'<p class="highlight">'+esc(t.question)+'</p>':'')
}

// Some file previews ignore scripts entirely. Render ordinary HTML first.
// Only a successful interactive render may replace it.
export function preview(data){
  return '<section id="snapshot" aria-label="Readable product maps"><div class="row"><strong>Aviator</strong><span class="cap">Read-only preview</span></div>'+
    '<p class="note">Open the downloaded file in a browser for interactive maps and agent briefs.</p>'+
    '<nav>'+join(data.projects,(p,i)=>'<a href="#map-'+i+'">'+esc(p.name)+'</a>')+'</nav>'+
    join(data.projects,(p,i)=>{
      if(data.preferDiscovery&&p.discovery?.journeys.length)p={...p,...p.discovery}
      const areas=p.overview?.proposals||p.overview?.areas||[]
      const intro='<article id="map-'+i+'"><div class="cap">'+esc(p.name)+' · Product overview</div>'+join(areas,a=>'<h2>'+esc(a.name)+'</h2><p>'+esc(a.outcome||'Suggested from source')+'</p>')
      if(!p.journeys.length)return intro+'<p>'+p.counts.files+' files · No traced journeys</p></article>'
      const j=p.journeys[0]
      const more=p.journeys.slice(1,24)
      return intro+'<div class="cap">'+esc(p.name)+' · '+p.journeys.length+(p.report?.paths?' inferred paths':p.generated?' leads':' journeys')+'</div><h2>'+esc(j.name)+'</h2>'+
        staticMap(p,j)+describe(p,j)+join(more,item=>'<details><summary>'+esc(item.name)+'</summary>'+describe(p,item)+'</details>')+
        (p.journeys.length>24?'<p class="note">Open the interactive viewer for the full list.</p>':'')+'</article>'
    })+'</section>'
}
