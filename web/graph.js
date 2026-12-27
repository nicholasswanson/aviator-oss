'use strict'

// Geometry stays independent of the viewer so the exported and live maps match.
function graphModel(project, journey, step, mode, positions, change) {
  const actions = Object.values(project.steps)
  const path = journey.path.map(k => project.steps[k])
  const code = mode === 'code'
  const unique = xs => [...new Set(xs.filter(Boolean))]
  const ids = t => code ? t.refs.map(r => r.file) : [t.from, t.to].filter(Boolean)
  const present = new Set(path.flatMap(ids))
  const focus = new Set(ids(step))
  const changed = new Set(change ? code ? change.files : change.steps.flatMap(k => ids(project.steps[k])) : [])
  let keys = code ? unique(actions.flatMap(ids)) : Object.keys(project.states)
  // In large indexes, keep the focus and its neighborhood. Other routes remain in the picker.
  const total = keys.length
  if (keys.length > 9) {
    const nearby = actions.filter(t => ids(t).some(k => present.has(k))).flatMap(ids)
    keys = unique([...focus, ...present, ...changed, ...nearby]).filter(k => keys.includes(k)).slice(0,9)
  }
  if (code) {
    const neighbors = keys.flatMap(k => project.imports[k] || [])
    keys = unique([...keys,...neighbors]).slice(0,9)
  }
  const visible = new Set(keys)
  const edges = []
  function connect(a,b,items,kind) {
    if (!visible.has(a) || !visible.has(b)) return
    const e = edges.find(e => e.a===a && e.b===b && e.kind===kind)
    if (e) e.items.push(...items)
    else edges.push({a,b,items:[...items],kind})
  }
  if (code) {
    for (const k of keys) {
      for (const to of project.imports[k]||[]) connect(k,to,actions.filter(t => ids(t).includes(k) && ids(t).includes(to)),'import')
    }
    for (const action of path) {
      const [first,...others] = unique(ids(action)).filter(k=>visible.has(k))
      for (const other of others) {
        if (!edges.some(e => [e.a,e.b].includes(first) && [e.a,e.b].includes(other))) connect(first,other,[action],'shared')
        else {
          const edge=edges.find(e => [e.a,e.b].includes(first) && [e.a,e.b].includes(other))
          if(!edge.items.includes(action)) edge.items.push(action)
        }
      }
    }
  } else for (const t of actions) connect(t.from,t.to,[t],'step')
  for (const edge of edges) {
    edge.active = edge.items.some(t => t.id===step.id)
    edge.on = edge.items.some(t => journey.path.includes(t.id))
    edge.changed = !!change && (code ? changed.has(edge.a) && changed.has(edge.b) : edge.items.some(t=>change.steps.includes(t.id)))
    edge.priority = edge.changed ? 3 : edge.active ? 2 : edge.on ? 1 : 0
  }
  const slots = [[.48,.45],[.18,.28],[.78,.34],[.24,.68],[.77,.71],[.5,.82],[.49,.12],[.15,.47],[.85,.52]]
  const smaller = {
    1:[[.5,.46]], 2:[[.28,.45],[.72,.45]], 3:[[.17,.55],[.5,.32],[.83,.55]],
    4:[[.21,.29],[.72,.25],[.78,.7],[.28,.72]]
  }
  const nodes=keys.map((k,i)=>{
    const slot = (smaller[keys.length]||slots)[i]
    const xy = (!code && ((mode==='custom' && positions[k]) || project.layout[k])) || slot
    const [x,y] = Array.isArray(xy) && xy.length===2 && xy.every(Number.isFinite) ? xy : slot
    const label = code ? k.split('/').at(-1) : project.states[k]
    return {key:k,label,x,y,active:focus.has(k),on:present.has(k),changed:changed.has(k),
      items:actions.filter(t=>ids(t).includes(k)).map(t=>t.id)}
  })
  return {nodes,edges:edges.sort((a,b)=>a.priority-b.priority),total}
}

function curvePoints(a,b,reverse,unit) {
  const dx=b.x-a.x, dy=b.y-a.y, dist=Math.hypot(dx,dy)
  const loop=dist<2
  const bend=Math.min(dist*.24,unit*(reverse ? .96 : .38))
  const cx=(a.x+b.x)/2 - dy/(dist||1)*bend
  const cy=(a.y+b.y)/2 + dx/(dist||1)*bend
  const points=[]
  for(let i=0;i<=48;i++){
    const t=i/48, u=1-t
    if(loop) points.push([a.x + 3*t*u*unit*1.45*(t-u), a.y - 3*t*u*unit*1.58])
    else points.push([u*u*a.x+2*t*u*cx+t*t*b.x,u*u*a.y+2*t*u*cy+t*t*b.y])
  }
  return points
}

function drawMap(canvas,graph,camera,colors,dpr,width,height) {
  canvas.width=Math.round(width*dpr)
  canvas.height=Math.round(height*dpr)
  const pen=canvas.getContext('2d')
  pen.scale(dpr,dpr)
  pen.lineCap='round'
  const xy=new Map()
  for (const n of graph.nodes) {
    const x=width/2+(n.x-.5)*width*camera.scale+camera.x
    const y=height/2+(n.y-.5)*height*camera.scale+camera.y
    xy.set(n.key,{x,y})
  }
  for (const e of graph.edges) {
    const reverse=graph.edges.some(o=>o.a===e.b && o.b===e.a)
    const unit=Math.min(width/10,height/10,65)*camera.scale
    const points=e.points=curvePoints(xy.get(e.a),xy.get(e.b),reverse,unit)
    const color=e.changed?colors.warm:e.on?colors.blue:colors.line
    pen.strokeStyle=pen.fillStyle=color
    pen.globalAlpha=e.priority>=2?1:e.on ? .62 : .84
    pen.lineWidth=e.priority>=2?2.6:e.on?1.8:1.15
    pen.setLineDash(e.kind==='shared'?[4,5]:[])
    pen.beginPath()
    points.forEach(([x,y],i)=>i?pen.lineTo(x,y):pen.moveTo(x,y))
    pen.stroke()
    if(e.kind==='shared')continue
    const at=e.a===e.b?26:29
    const [x,y]=points[at], [px,py]=points[at-1]
    const angle=Math.atan2(y-py,x-px)
    pen.save()
    pen.translate(x,y)
    pen.rotate(angle)
    const size=e.priority>=2?5:3.8
    pen.beginPath()
    pen.moveTo(size,0)
    pen.lineTo(-size,-size*.8)
    pen.lineTo(-size,size*.8)
    pen.closePath()
    pen.fill()
    pen.restore()
  }
  return xy
}

export {graphModel,curvePoints,drawMap}
