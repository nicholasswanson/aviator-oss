// A stage can appear along several journeys. Keep its shared workflow identity,
// and bind a signal to the specific occurrence(s) covered by the evidence.
export function productGraph(account,areas,product){
  const r=account
  const routes=r.selected?[r.first]:r.routes
  const groups=routes.map(j=>({...j,stages:j.stages.map((s,i)=>({
    ...s,index:i,signals:[],screens:areas.find(d=>d.id===s.goal)?.pages.length||0
  }))}))
  if(!groups.length){
    groups.push({id:'',unmapped:true,name:product,goals:areas.map(a=>a.id),
      stages:areas.map((a,index)=>({goal:a.id,label:a.name,index,signals:[],screens:a.pages.length}))})
  }
  const connections=[],seen=new Map()
  for(const [g,j] of groups.entries()){
    for(const s of j.stages){
      const other=seen.get(s.goal)
      if(other&&other.g!==g)connections.push({from:other,to:{g,index:s.index}})
      else if(!other)seen.set(s.goal,{g,index:s.index})
    }
  }
  const signals=r.rows.map((x,id)=>{
    const targets=[]
    groups.forEach((j,g)=>{
      if(x.journey&&j.id!==x.journey)return
      for(const s of j.stages){
        if(!x.goals?.includes(s.goal))continue
        s.signals.push(id)
        targets.push({g,index:s.index})
      }
    })
    return {...x,id,targets,extra:r.extra[id],group:targets[0]?.g??-1}
  })
  return {groups,signals,connections}
}

// Deterministic polar placement. Activity never changes a workflow's order.
export function orbit(count,center,radius,reverse=false){
  return Array.from({length:count},(_,i)=>{
    const t=count===1?.5:i/(count-1)
    const a=Math.PI*(.96-.92*t)
    return {x:center.x-radius.x*Math.cos(Math.PI-a),
      y:center.y+(reverse?1:-1)*radius.y*(Math.sin(a)+.09*Math.sin(i*3.6))}
  })
}

// Zoom is a transform of one plane. No graph nodes, view centers or semantic
// levels participate in it. The pivot may move between events (two-finger pan).
export function zoomAt(cam,x,y,next,dx=0,dy=0,min=.15,max=3.6){
  const z=Math.max(min,Math.min(max,next))
  const ratio=z/cam.z
  return {z,x:x+dx-(x-cam.x)*ratio,y:y+dy-(y-cam.y)*ratio}
}

// Normalize a mouse detent, pixel scroll or trackpad pinch to log scale.
export function zoomDelta(delta,mode=0,pinch=false){
  const unit=mode===2?.2:mode===1?.052:pinch?.009:.0021
  return Math.max(-.32,Math.min(.32,-delta*unit))
}

// Exact critically damped response in log space. Keep velocity across ticks
// and integrate by elapsed time, independent of display refresh rate.
export function zoomFrame(cam,motion,elapsed,min,max){
  const {target,x,y,tau}=motion
  const d=Math.log(cam.z/target)
  const v=motion.velocity*d>0?0:motion.velocity
  const t=Math.max(0,elapsed)
  const decay=Math.exp(-t/tau)
  const a=v+d/tau
  const error=(d+a*t)*decay
  const done=Math.abs(error)<.00004||d*error<=0
  const velocity=done?0:(v-a*t/tau)*decay
  const z=done?target:target*Math.exp(error)
  return {camera:zoomAt(cam,x,y,z,0,0,min,max),velocity,done}
}

// This level carries no journey order. A signal belongs to every area
// touched by its workflow IDs. Missing coverage stays at product level.
export function areaGraph(groups,workflows,r){
  const states=ids=>[
    r.changes,
    r.tasks,
    [...r.attention,...r.checks]
  ].map(xs=>xs.some(x=>x.goals.some(id=>ids.includes(id))))
  return groups.map(group=>{
    const children=group.goals.map(k=>workflows.find(w=>w.id===k)).filter(Boolean).map(w=>{
      const stage=r.routes.flatMap(j=>j.stages).find(s=>s.goal===w.id)
      return {goal:w.id,label:w.topic||stage?.label||w.name,screens:w.pages.length,states:states([w.id])}
    })
    const journeys=r.routes.filter(j=>j.goals.some(k=>group.goals.includes(k)))
    return {...group,children,journeys,states:states(group.goals)}
  })
}

// Seed small portfolios around a single hub. A larger portfolio grows
// vertically in paired columns and is accessible through pan, fit and search.
export function areaLayout(n,W,H){
  const narrow=W<780, width=Math.max(312,W), rows=Math.ceil(n/2)
  const height=Math.max(H,n>4?rows*(narrow?176:238):narrow?400:410)
  const mid={x:width/2,y:height*(n===3?.46:.48)}
  const radius=Math.min(width*(narrow?.26:.228),425)
  const rise=Math.min(height*.235,270)
  const points=Array.from({length:n},(_,i)=>{
    const side=i%2?1:-1
    let x=mid.x+side*radius,y=mid.y
    if(n===1)y=mid.y-rise*.57
    else if(n===2)y+=side*rise*.68
    else if(n===3){
      if(i===2){x=mid.x-(narrow?0:radius*.19);y=mid.y+rise*1.25}
      else y=mid.y-rise*(i?.61:.79)
    }else if(n===4)y=mid.y+(i<2?-rise:rise)*(i%2?.95:1.05)
    else y=(Math.floor(i/2)+.5)*height/rows
    return {x,y,side}
  })
  if(n===1)Object.assign(mid,{x:mid.x+radius*.46,y:mid.y+rise*.56})
  return {width,height,mid,points}
}
