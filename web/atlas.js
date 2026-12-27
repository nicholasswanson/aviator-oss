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

// Keep the map point under the pointer fixed, including during a moving pinch.
export function zoomAt(cam,x,y,next,dx=0,dy=0){
  const z=Math.max(.15,Math.min(3.6,next))
  return {z,x:x+dx-(x-cam.x)*z/cam.z,y:y+dy-(y-cam.y)*z/cam.z}
}
