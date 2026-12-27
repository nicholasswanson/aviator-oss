// The product canvas owns a camera. Inspection and task editing use the same
// plan, evidence and dialogs as Code and Custom.
  let account,focus='',span=7,daysBack=0
  let scrubbing=false,selection=null
  function resetTools(){
    scrubbing=false
    daysBack=0
    selection=null
  }
  const routeBy=id=>account.routes.find(j=>j.id===id)
  const identity=()=>({x:0,y:0,z:1})
  let cam=identity(),bounds,space='',mapData,container,cameraLayer,observer
  const pointers=new Map()
  const symbols={
    fit:'M3 9V4h5 M16 4h5v5 M21 15v5h-5 M8 20H3v-5 M8 12h8 M12 8v8',
    minus:'M5 12h14',plus:'M5 12h14 M12 5v14',
    search:'M16 16l5 5 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
    layers:'m12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
    box:'M3 6h7l2 2h9v12H3z M3 10h18',
    time:'M4 10a8.5 8.5 0 1 1 1 7 M4 4v6h6 M12 7v5l3 2',
    map:'M5 6l12 12 M5 6L5 18 M5 6l14-1 M8 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M7 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M21 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M20 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    done:'m5 12 4 4L19 6',running:'M5 13h3l3-9 3 16 3-9 3 1',review:'M12 4v10 M12 18v1',
    back:'m10 5-7 7 7 7 M4 12h16',arrow:'M5 19 19 5 M7 5h12v12',
    menu:'M5 6h14M5 12h14M5 18h14',down:'m6 9 6 6 6-6'
  }
  const icon=name=>'<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+symbols[name]+'"/></svg>'
  const tool=(glyph,action,label,k='',visible=false,cls='')=>'<button type="button" class="mp-tool '+cls+'" data-do="'+action+'" data-key="'+html(k)+'" aria-label="'+html(label)+'" title="'+html(label)+'">'+icon(glyph)+(visible?'<span>'+html(label)+'</span>':'')+'</button>'
  function refreshGraph(){
    const after=span===0?read(localKey()+'.read',0):0
    account=returnModel(p,w,areas,{focus,days:span||7,after,daysBack})
    mapData=productGraph(account,areas,p.purpose||p.name)
    return after
  }
  function landing(nav){
    const after=refreshGraph()
    const r=account,clock=r.demo?'Example':r.source.asOf?'Snapshot':r.live?'Local':'Export'
    const key=JSON.stringify([current,focus])
    if(key!==space){space=key;cam=identity()}
    const lenses=['product','code','custom']
    const modes='<div class="mp-mode">'+many(lenses,k=>btn(k[0].toUpperCase()+k.slice(1),'lens',k,'','aria-pressed="'+(k==='product')+'"'))+'</div>'
    const label=after?'Since review':r.range
    const options=tool('time','period',clock+' · '+label,'',true,'mp-range')
    const choose=r.routes.length>1&&!r.selected
    const start=tool('plus',selection?'finishScope':choose?'choose':'start','New program',r.first?.id,true,'mp-new')
    const mast=nav.replace('<span class="gap"></span>','<span class="gap"></span>'+modes+'<span class="gap mp-gap"></span>').replace(btn('Workspace','settings','','border'),start+tool('menu','menu','Workspace'))
    const edge=tool('minus','out','Zoom out')+tool('fit','fit','Fit map')+tool('plus','in','Zoom in')
    const side=tool('layers','index','Journeys','',true)+tool('box','programs','Programs','',true)+(p.timeline?tool('time','detail','Paths & history'):'')
    const normal=(r.selected?tool('back','unfocus','All journeys','',true):options)+
      (r.selected?options:'<div class="mp-top-end">'+tool('search','find','Search map')+tool('layers','views','Views','',true,'mp-switch')+'</div>')
    const top=selection?tool('back','resetTools','Cancel','',true)+'<span id="mp-selected" role="status"></span>'+tool('done','finishScope','Continue','',true):
      scrubbing?'<label class="mp-track">Changes through <output id="mp-day" for="mp-scrub">'+r.date(r.through)+'</output><input type="range" aria-label="Changes through date" aria-valuetext="'+r.date(r.through)+'" id="mp-scrub" min="1" max="'+span+'" value="'+(span-daysBack)+'"></label>'+tool('done','resetTools','Done','',true):normal
    return '<div class="mp-frame">'+mast+(error?issue(error):'')+
      '<div class="mp-map"><div class="mp-top">'+top+'</div>'+
      '<div id="mp-viewport" tabindex="0" aria-label="Spatial product map. Drag to pan, pinch or use plus and minus to zoom. Press zero to fit.">'+
      '<div id="mp-world"></div></div>'+
      '<div class="mp-bottom"><div class="mp-dock">'+side+'</div><div class="mp-dock mp-zoom">'+edge+'</div></div></div></div>'
  }
  const xy=(x,y)=>'left:'+x+'px;top:'+y+'px;'
  const trace=(a,b,arc=0)=>{
    const dx=b.x-a.x,dy=b.y-a.y
    return 'M'+a.x+' '+a.y+' Q'+((a.x+b.x)/2-dy*arc)+' '+((a.y+b.y)/2+dx*arc)+' '+b.x+' '+b.y
  }
  function note(x){
    const state=x.id
    const glyph=['done','running','review'][state]
    const attached=x.targets.length>0
    const more=x.extra?' <b>+'+x.extra+'</b>':''
    const active=state===1&&account.tasks.some(t=>t.text===x.text&&t.state===x.state)
    return '<button data-do="story" data-key="'+state+'" class="mp-note sig'+state+(attached?'':' general')+(active?' active':'')+'">'+
      '<span class="mp-kicker"><i>'+icon(attached?glyph:'time')+'</i>'+html(x.label)+more+'</span>'+
      '<span class="mp-note-text">'+html(x.text)+'</span>'+(x.detail?'<span class="mp-detail">'+html(x.detail)+'</span>':'')+'</button>'
  }
  function renderSpace(){
    if(!container?.isConnected||!container.clientWidth||!container.clientHeight)return
    const W=container.clientWidth,H=container.clientHeight
    const {groups,signals,connections}=mapData
    const phone=W<860,short=phone&&H<610,multi=groups.length>1
    const tight=!phone&&W<1080
    const N=Math.min(2,groups.length)
    const longest=Math.max(...groups.map(j=>j.stages.length))
    const minW=phone?Math.max(318,longest*74):Math.max(860,longest*206)
    const width=Math.max(W,minW),mid=width/2
    const nw=phone?Math.min(396,W-(short?46:65)):Math.min(346,Math.round(width*.218))
    cameraLayer.className=(phone?'narrow ':'wide ')+(short?'short ':'')+(multi?'multi ':'')+(tight?'tight':'')
    cameraLayer.style.setProperty('--noteWidth',nw+'px')
    cameraLayer.innerHTML=many(signals,note)
    const labels=[...cameraLayer.querySelectorAll('.mp-note')]
    const heights=labels.map(el=>el.offsetHeight)
    const k=signals.map(x=>x.group<0?N-1:x.group)
    const calls=groups.map((_,g)=>signals.filter(x=>k[x.id]===g))
    const topPad=phone?(short?6:12):25
    const clusterMin=short?117:phone?148:multi?261:385
    const labelSpace=heights.reduce((s,h)=>s+h,0)+labels.length*(short?8:16)
    const available=Math.max(H-2*topPad,clusterMin*N+(phone?labelSpace:0))
    const groupH=phone?(available-labelSpace)/N:available/N
    const height=available+topPad*2+Math.max(0,groups.length-2)*groupH
    bounds={width,height,W,H}
    const nodes=[],paths=[],edges=[],back=[],all=[],leaders=[]
    const line=(d,cls)=>'<path d="'+d+'" class="'+cls+'"/>'
    const marker=(a,b,bend)=>{
      const dx=b.x-a.x,dy=b.y-a.y
      const x=(a.x+b.x)/2-dy*bend/2,y=(a.y+b.y)/2+dx*bend/2
      return '<path class="mp-tip" transform="translate('+x+' '+y+') rotate('+Math.atan2(dy,dx)*180/Math.PI+')" d="M-3 -3L1 0 -3 3"/>'
    }
    const tint=i=>' sig'+i
    const anchor=(index,x,y,right=false)=>{
      const el=labels[index]
      el.style.left=x+'px'
      el.style.top=y+'px'
      el.classList.toggle('align-end',right)
      leaders[index]={x:right?x+nw-9:x+9,y:y+(short?8:10),right}
    }
    let y=topPad,slot=0
    function placeNote(x){
      const target=x.targets[0]
      const side=target?target.index-(groups[target.g].stages.length-1)/2:0
      const right=side===0?slot%2===0:side>0
      slot++
      const xoff=short?15:22
      anchor(x.id,right?width-nw-xoff:xoff,y,right)
      y+=heights[x.id]+(short?8:16)
    }
    for(const [g,j] of groups.entries()){
      const tags=calls[g]
      const invert=!phone&&multi&&g%2===1
      if(phone&&tags.length)placeNote(tags[0])
      const h=groupH
      const cy=y+h*(phone?(short?.55:.57):invert?.414:multi?.586:.62)
      const turn=g%2?-1:1
      const center={x:mid+(multi?turn*width*(phone?-.035:-.038):0),y:cy}
      const key=j.id||''
      const tone=g%4
      const rx=phone?Math.min(width*.355,250):width*.17
      const ry=phone?Math.min(h*(short?.30:.36),142):h*(multi?.38:.43)
      const points=orbit(j.stages.length,{x:mid,y:cy},{x:rx,y:ry},invert)
      for(const [i,pt] of points.entries()){
        const u=i/(points.length-1||1)
        pt.x=mid+(pt.x-mid)*.4+(u-.5)*rx*1.2
        if(points.length===1)pt.x=mid
        if(!phone){
          pt.y-=turn*(1-u)*ry*.24
          pt.x+=Math.sin(i*2.5+g)*Math.min(18,rx*.09)
        }
      }
      const labelWidth=phone?Math.min(width*.81,368):Math.min(352,width*.288)
      all.push({points,center,g})
      back.push('<div class="mp-island hue'+tone+'" style="'+xy(center.x,cy+(invert?1:-1)*ry*.4)+'width:'+rx*3.1+'px;height:'+Math.min(460,h*1.4)+'px"></div>')
      nodes.push('<button class="mp-core hue'+tone+(invert?' invert':'')+'" data-do="'+(j.unmapped?'mapping':account.selected?'journeyInfo':'journey')+'" data-key="'+html(key)+'" style="'+xy(center.x,cy)+'width:'+labelWidth+'px"><i class="mp-seed">'+icon(j.unmapped?'plus':account.selected?'arrow':'map')+'</i><span>'+html(j.name)+'</span>'+(j.unmapped?'<small>Map with an agent</small>':'')+'</button>')
      points.forEach((pt,i)=>{
        const s=j.stages[i],toneClass=s.signals.length?tint(s.signals[0]):' hue'+tone
        const side=pt.x<center.x?-1:1
        const pos=invert?'below':'above'
        const labelW=phone?Math.min(105,width/Math.max(3,points.length)-6):Math.min(136,width*.105)
        const rings=!phone?many(Array.from({length:Math.min(5,s.screens)}),(_,q)=>{
          const t=(q-(Math.min(5,s.screens)-1)/2)*.44+(invert?-1:1)*(side<0?1.09:2.05)
          const a={x:pt.x+32*Math.cos(t),y:pt.y+32*Math.sin(t)}
          return line(trace(pt,a),'mp-twig')+'<circle cx="'+a.x+'" cy="'+a.y+'" r="2.8" class="mp-bud"/>'
        }):''
        paths.push(line(trace(center,pt,.13*side),'mp-branch hue'+tone)+rings)
        if(i&&!j.unmapped){
          const bend=invert?.13:-.13
          paths.push(line(trace(points[i-1],pt,bend),'mp-sequence hue'+tone)+marker(points[i-1],pt,bend))
        }
        nodes.push('<button class="mp-stage '+pos+toneClass+'" data-do="area" data-key="'+html(s.goal)+'" style="'+xy(pt.x,pt.y)+'--label:'+labelW+'px">'+
          '<i class="mp-orb">'+(j.unmapped?'':i+1)+many(s.signals.slice(1),v=>'<b class="sig'+v+'"></b>')+'</i>'+
          '<span>'+html(s.label)+'</span></button>')
      })
      y+=h
      if(phone)tags.slice(1).forEach(placeNote)
    }
    function location(v){return all[v.g].points[v.index]}
    const rootAt={x:phone?8:mid-width*.133,y:multi?(all[0].center.y+all[1].center.y)/2:all[0].center.y}
    if(!multi)Object.assign(rootAt,all[0].center)
    for(let g=1;g<groups.length;g++){
      const a=all[g-1].center,b=all[g].center
      const mx=phone?6:mid-width*.18
      const spine=phone?'M'+a.x+' '+a.y+' C'+mx+' '+a.y+' '+mx+' '+(a.y+20)+' '+mx+' '+(a.y+44)+' L'+mx+' '+(b.y-44)+' Q'+mx+' '+b.y+' '+b.x+' '+b.y:
        'M'+a.x+' '+a.y+' C'+mx+' '+a.y+' '+mx+' '+b.y+' '+b.x+' '+b.y
      if(!connections.length||!phone)paths.push(line(spine,'mp-family'))
    }
    for(const c of connections){
      const a=location(c.from),b=location(c.to)
      const gutter=phone?14:mid+width*.20
      edges.push(line('M'+a.x+' '+a.y+' C'+gutter+' '+a.y+' '+gutter+' '+b.y+' '+b.x+' '+b.y,'mp-shared'))
    }
    if(!phone){
      // Enumerate the six nonempty left/right splits. Prefer the short
      // connection and a clear vertical interval for each annotation.
      const chosen=signals.map(x=>{
        const points=x.targets.length?x.targets.map(location):[rootAt]
        return {x:points.reduce((v,s)=>v+s.x,0)/points.length,y:points.reduce((v,s)=>v+s.y,0)/points.length,id:x.id}
      })
      const inset=width*.038
      let best,score=Infinity
      for(let mask=1;mask<7;mask++){
        const layout=[]
        let cost=0
        for(const side of [0,1]){
          const section=chosen.filter(o=>((mask>>o.id)&1)===side).sort((a,b)=>a.y-b.y)
          const extent=section.reduce((n,o)=>n+heights[o.id],0)
          const minSpace=Math.min(110,Math.max(18,H-extent-42))
          const align=side?width-inset-nw:inset
          let prev=14,room=extent+(section.length-1)*minSpace
          for(const o of section){
            const h=heights[o.id]
            const target=clamp(o.y-h*.21,prev,height-16-room)
            const dx=align+(side?0:nw)-o.x,dy=target-o.y
            cost+=Math.hypot(dx,dy*1.7)+Math.abs(dx)*.2
            prev=target+h+minSpace
            room-=h+minSpace
            layout.push([o.id,align,target,!side])
          }
        }
        if(cost<score){best=layout;score=cost}
      }
      best.forEach(args=>anchor(...args))
    }
    for(const x of signals){
      const a=leaders[x.id]
      const targets=x.targets.length?x.targets.map(location):[rootAt]
      for(const b of targets){
        const track=7+x.id*(short?3:4)
        const mx=phone?(a.right?width-track:track):(a.x+b.x)*.5
        const elbow=Math.min(28,Math.abs(b.y-a.y)*.26)*Math.sign(b.y-a.y)
        const d=phone?'M'+a.x+' '+a.y+' Q'+mx+' '+a.y+' '+mx+' '+(a.y+elbow)+' L'+mx+' '+(b.y-elbow)+' Q'+mx+' '+b.y+' '+(mx+(b.x-mx)*.33)+' '+b.y+' L'+b.x+' '+b.y:
          'M'+a.x+' '+a.y+' C'+mx+' '+a.y+' '+mx+' '+b.y+' '+b.x+' '+b.y
        edges.push(line(d,'mp-lead '+(x.targets.length?'sig'+x.id:'neutral')))
      }
    }
    cameraLayer.style.width=width+'px'
    cameraLayer.style.height=height+'px'
    cameraLayer.insertAdjacentHTML('afterbegin',back.join('')+'<svg class="mp-wires" aria-hidden="true">'+paths.join('')+edges.join('')+'</svg>'+nodes.join(''))
    // Suppress lines beneath text. A label can never be mistaken for an edge.
    const svg=cameraLayer.querySelector('.mp-wires')
    const worldRect=cameraLayer.getBoundingClientRect()
    const scale=worldRect.width/width
    const cover=rect=>'<rect x="'+((rect.left-worldRect.left)/scale-3)+'" y="'+((rect.top-worldRect.top)/scale-2)+'" width="'+(rect.width/scale+6)+'" height="'+(rect.height/scale+4)+'" rx="4" fill="black"/>'
    const covers=many([...cameraLayer.querySelectorAll('.mp-stage span,.mp-core span,.mp-note-text,.mp-detail,.mp-kicker')],el=>{
      // Balanced titles can leave blank space on both sides. Only mask the
      // actual lines so links between the two clusters remain continuous.
      if(!phone&&multi&&el.matches('.mp-core span')){
        const range=document.createRange()
        range.selectNodeContents(el)
        return many([...range.getClientRects()],cover)
      }
      return cover(el.getBoundingClientRect())
    })
    svg.innerHTML='<defs><mask id="mp-clear" maskUnits="userSpaceOnUse" x="-5" y="-5" width="'+(width+10)+'" height="'+(height+10)+'"><rect width="'+width+'" height="'+height+'" fill="white"/>'+covers+'</mask></defs><g mask="url(#mp-clear)">'+svg.innerHTML+'</g>'
    if(selection)syncScope()
    applyCamera()
  }
  function syncScope(){
    for(const id of selection)if(!region(id))selection.delete(id)
    for(const b of cameraLayer.querySelectorAll('.mp-stage,.mp-core[data-do="journey"]')){
      const k=b.dataset.key
      const ids=b.dataset.do==='area'?[k]:routeBy(k).goals
      const on=ids.filter(id=>selection.has(id)).length
      b.setAttribute('aria-pressed',on===ids.length?'true':on?'mixed':'false')
    }
    $('mp-selected').textContent=selection.size?stat(selection.size,'workflow'):'Pick steps or journeys'
    for(const b of root.querySelectorAll('[data-do="finishScope"]'))b.disabled=!selection.size
  }
  function toggleScope(action,k){
    if(sheet.open||!selection||!['journey','area'].includes(action))return false
    const ids=action==='area'?[k]:routeBy(k).goals
    const remove=ids.every(id=>selection.has(id))
    for(const id of ids)remove?selection.delete(id):selection.add(id)
    syncScope()
    return true
  }
  function applyCamera(){
    if(!bounds||!cameraLayer)return
    const {W,H,width,height}=bounds
    cam.x=clamp(cam.x,Math.min(0,W*.28-width*cam.z),W*.72)
    cam.y=clamp(cam.y,Math.min(0,H*.22-height*cam.z),H*.78)
    cameraLayer.style.transform='translate('+cam.x+'px,'+cam.y+'px) scale('+cam.z+')'
    container.style.backgroundPosition=cam.x+'px '+cam.y+'px'
    container.style.backgroundSize=(20*clamp(cam.z,.6,1.6))+'px '+(20*clamp(cam.z,.6,1.6))+'px'
    container.dataset.zoom=cam.z.toFixed(3)
  }
  function zoomStep(action){
    const {W,H,width,height}=bounds
    if(action==='fit'){
      const z=Math.min(1,W/width,H/height)
      cam={x:(W-width*z)/2,y:(H-height*z)/2,z}
    }else cam=zoomAt(cam,W/2,H/2,cam.z*(action==='in'?1.25:.8))
    applyCamera()
  }
  function mountMap(){
    container=$('mp-viewport')
    cameraLayer=$('mp-world')
    if(!container)return
    renderSpace()
    const scrub=$('mp-scrub')
    if(scrub)scrub.oninput=()=>{
      daysBack=span-scrub.valueAsNumber
      refreshGraph()
      $('mp-day').value=account.date(account.through)
      scrub.setAttribute('aria-valuetext',account.date(account.through))
      renderSpace()
    }
    if(typeof ResizeObserver==='function'){
      observer=new ResizeObserver(()=>{
        if(!container.clientWidth||bounds?.W===container.clientWidth&&bounds?.H===container.clientHeight)return
        cam=identity()
        renderSpace()
      })
      observer.observe(container)
    }
    const point=e=>{
      const box=container.getBoundingClientRect()
      return {x:e.clientX-box.left,y:e.clientY-box.top}
    }
    const midpoint=()=>{
      const [a,b]=pointers.values()
      return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))}:{...a,d:1}
    }
    let start
    container.addEventListener('pointerdown',e=>{
      if(e.button!==0||pointers.size>1)return
      shifted=false
      pointers.set(e.pointerId,point(e))
      start=midpoint()
      if(pointers.size===2)shifted=true
    })
    container.addEventListener('pointermove',e=>{
      if(!pointers.has(e.pointerId))return
      const from=midpoint()
      pointers.set(e.pointerId,point(e))
      const to=midpoint()
      if(!shifted&&Math.hypot(to.x-start.x,to.y-start.y)<5)return
      shifted=true
      container.setPointerCapture(e.pointerId)
      container.classList.add('mp-dragging')
      cam=zoomAt(cam,from.x,from.y,cam.z*to.d/from.d,to.x-from.x,to.y-from.y)
      applyCamera()
    })
    const stop=e=>{
      pointers.delete(e.pointerId)
      if(!pointers.size){
        container.classList.remove('mp-dragging')
        setTimeout(()=>{if(!pointers.size)shifted=false},50)
      }
    }
    for(const event of ['pointercancel','pointerup'])container.addEventListener(event,stop)
    // Touch starts with capture on the child under each finger. Its loss
    // bubbles here when the map takes over an ongoing pan or pinch.
    container.addEventListener('lostpointercapture',e=>{if(e.target===container)stop(e)})
    container.addEventListener('pointerleave',e=>{if(!container.hasPointerCapture(e.pointerId))stop(e)})
    container.addEventListener('wheel',e=>{
      e.preventDefault()
      const {x,y}=point(e)
      cam=zoomAt(cam,x,y,cam.z*Math.exp(clamp(-e.deltaY*.0025,-.32,.32)))
      applyCamera()
    },{passive:false})
    container.addEventListener('keydown',e=>{
      if(['+','=','-','0'].includes(e.key))zoomStep(e.key==='0'?'fit':e.key==='-'?'out':'in')
      else if(e.key.startsWith('Arrow')){
        cam.x+=e.key==='ArrowRight'?-50:e.key==='ArrowLeft'?50:0
        cam.y+=e.key==='ArrowDown'?-50:e.key==='ArrowUp'?50:0
        applyCamera()
      }else return
      e.preventDefault()
    })
  }
  function controls(){
    const r=account
    const inspect=p.journeys.length||p.timeline?btn(p.timeline?'Paths & history →':'Inspect paths →','detail'):''
    show('Workspace',flex(btn('Plan & settings','settings','','border')+btn('Programs','programs')+btn('Journeys','index'))+
      title('Explore')+flex(btn('Product','lens','product')+btn('Code','lens','code')+btn('Custom','lens','custom')+btn('Search map','find'))+
      flex(btn('All workflows','all')+btn('Sources','inventory')+btn('Design system','ui')+inspect)+
      title('Time')+flex(btn('Change window','period')+btn('Changes','history')+btn('Activity','activity'))+
      title('Reading the map')+sub('Large nodes are journeys. Follow the numbered steps in order. A dotted link joins two appearances of the same workflow. Pick a journey to focus or a step to inspect its evidence.')+
      sub((r.partial?'History is partial. ':'')+(r.source.scope||'The local map shows tracked tasks and source changes. Check production independently.'))+
      (p.example?flex(btn('Completed example →','example')+'<a href="https://github.com/nicholasswanson/aviator-oss" target="_blank" rel="noreferrer">Get the source ↗</a>'):''))
  }
  function indexPanel(){
    const r=account
    show('Journeys',sub(p.reading?.purpose||p.purpose||p.name)+
      many(r.routes,j=>box(btn(j.name,'journey',j.id,'ov-entry')+sub(j.outcome)+flex(btn('Start program','start',j.id,'border')+btn('Edit journey','route',j.id))))+
      flex(btn('＋ Journey','route','','border')+btn('＋ Goal','goal')+btn('All workflows','all')+btn('Map with an agent','mapping'))+
      sub((r.routes.some(j=>!j.owned)?'Proposed from source. ':'')+(areas.some(x=>x.stale)?'Source changed. Check affected workflows. ':''))+
      (p.journeys.length||p.timeline?btn(p.timeline?'Paths & history →':'Inspect paths →','detail'):''))
  }
  function searchMap(){
    show('Find on map','<label class="ov-field">Journeys and workflows<input type="search" id="mp-search" placeholder="Search by name"></label>'+
      '<div id="mp-results">'+many(account.routes,j=>btn(j.name,'journey',j.id,'ov-entry'))+
      many(areas,d=>btn(d.name,'area',d.id,'ov-entry'))+many(activated(),programRow)+'</div>')
    const input=$('mp-search')
    input.oninput=()=>{
      for(const el of $('mp-results').children)el.hidden=!el.textContent.toLowerCase().includes(input.value.toLowerCase().trim())
    }
    input.focus()
  }
  function showJourney(j){
    const affected=w.programs.filter(a=>!a.closed&&a.scope.some(g=>j.goals.includes(g)))
    show(j.name,sub(j.outcome)+flex(btn('Start program','start',j.id,'primary')+btn('Edit journey','route',j.id))+
      title('Workflows')+many(j.stages,(s,i)=>btn((i+1)+' · '+s.label,'area',s.goal,'ov-entry'))+
      (affected.length?title('Programs')+many(affected,programRow):'')+flex(btn('All journeys','unfocus')+btn('Interface code','ui')))
  }
  function mapAction(action,k){
    if(['in','out','fit'].includes(action))zoomStep(action)
    if(action==='journeyInfo')showJourney(routeBy(k))
    if(action==='menu')controls()
    if(action==='find')searchMap()
    if(action==='views')show('View',flex(btn('Product','lens','product','primary')+btn('Code','lens','code','border')+btn('Custom','lens','custom','border')))
    if(action==='index')indexPanel()
    if(action==='programs')show('Programs',flex(btn('＋ New program','new','','primary')+btn('Select on map','selectScope','','border')+btn('Activity','activity'))+
      (activated().length?many(activated(),programRow):sub('Start from a journey or select several workflows to brief an agent.'))+
      (w.programs.some(a=>a.closed)?btn('Completed programs','closed'):'')+
      (p.example?btn('Completed example →','example'):''))
  }
  function routeForm(j){
    if(!areas.length)return goalForm()
    const choices=[{id:'',name:'Choose workflow'},...areas]
    show(j?'Edit journey':'Define a journey',form('route',j?.id,field('Journey name','name',j?.name,'text','From discovering a title to finishing a book')+
      field('What is the person trying to achieve?','outcome',j?.outcome,'textarea')+title('Stages in order')+sub('Connect at least two stages to existing workflows. Clear both fields to remove a stage.')+
      many(Array.from({length:10}),(_,i)=>{
        const s=j?.stages[i]
        return (i===5?'<details><summary>More stages</summary>':'')+
          '<div class="la-edit"><input name="label" aria-label="Stage '+(i+1)+'" placeholder="Stage '+(i+1)+'" maxlength="56" value="'+html(s?.label)+'"><select name="workflow" aria-label="Workflow '+(i+1)+'">'+options(choices,s?.goal||'')+'</select></div>'
      })+'</details>','Save journey'))
  }
  function periodPanel(){
    const r=account,checkpoint=read(localKey()+'.read',0)
    show('Change window',title(new Date(r.end).toLocaleString())+para('This window filters product changes. Work and decisions always show the latest known state.')+
      flex(btn('Last 7 days','span','7','border')+btn('Last 28 days','span','28','border')+(checkpoint?btn('Since my review','span','0','border'):''))+
      (span?btn('Scrub changes','scrub','','border'):'')+
      sub(r.source.scope||'Checked against the local branch and tracked tasks. Git history alone cannot establish release.')+
      (r.partial?issue('Some history is unavailable.'): '')+
      (r.demo||!r.source.asOf&&!r.live?'':flex(btn('Mark reviewed through '+r.date(r.end),'checkpoint','','primary'))+sub('Saves this point in this browser. Nothing is approved.'))+
      (checkpoint?sub('Last marked '+new Date(checkpoint).toLocaleString()):'')+btn('Inspect history','history'))
  }
  function historyPanel(){
    const r=account
    const record=x=>box(title(r.date(x.time)+' · '+short(x.head)+(x.support?' · Supporting activity':''))+para(x.subject)+
      (x.deployment?fileLinkPlain('Production · '+x.deployment):'')+many(x.files,f=>fileLink(f)))
    show('Changes · '+r.range,sub(r.source.scope||'Source history on the checked out branch. Check a release independently.')+
      flex(btn('Change window','period')+btn('Review workflows','mapping')+btn('Activity','activity'))+
      many(r.changes,x=>box(title(x.state+' · '+r.date(x.time))+para(x.text)+chips(x.goals)))+
      (r.partial?issue('History is partial. Some changes may be missing.'):'')+
      (r.unclassified.length?sub('Some revisions have no confirmed product impact. Inspect their diffs before updating this account.'):'')+
      title('Revisions')+(r.records.length?many(r.records,record):sub('No revisions in the available window.'))+
      (r.older.length?'<details><summary>Earlier evidence</summary>'+many(r.older,x=>para(x.text)+many(x.records,record))+'</details>':''))
  }
  function story(i){
    const r=account,j=r.first
    const list=[r.changes,[...r.tasks,...r.plans],[...r.attention,...r.checks]][i]
    const xs=r.selected?r.highlights(j,list):list
    const copy=r.rows[i]
    show(['What changed','Work in progress','Your attention'][i],title(i?'As of '+r.date(r.end):r.range)+
      (!xs.length?para(copy.text)+(copy.detail?sub(copy.detail):''):'')+
      many(xs,x=>{
        const affected=r.routes.filter(v=>r.highlights(v,[x]).length)
        const route=affected[0]
        return box(title(x.state+(x.time?' · '+r.date(x.time):''))+'<h2>'+html(x.text)+'</h2>'+(x.detail?para(x.detail):'')+
          many(affected,v=>sub(v.name))+
          (x.outdated?issue('Source has changed since this reading. Check the current product.'): '')+
          (x.task?btn(i===2?'Review task →':'Open task →','task',x.task,'primary'):x.program?btn('Open program','program',x.program,'primary'):
            x.shared?btn('Start program','new',x.goal,'primary'):btn('Start program','start',route?.id,'primary'))+chips(x.goals)+
          (x.file?fileLink(x.file)+sub('A proposed question based on linked evidence. Check it in the actual product.'): '')+
          many(x.records||[],v=>fileLinkPlain((v.deployment?'Production · '+v.deployment+' · ':'')+v.head)+many(v.files,f=>fileLink(f))))
      })+
      (i===0?btn('Inspect history →','history','','border')+btn('Review new changes','mapping'):i===1?many(r.source.drafts||[],d=>box(title('Draft · '+r.date(d.updated))+para(d.title)+chips([d.goal])))+btn('All activity','activity'):btn('Check map evidence','inventory'))+
      (p.journeys.length||p.timeline?btn('Paths & history →','detail'):''))
  }
  function landscapeAction(action,k){
    if(action==='resetTools'){resetTools();home();return}
    if(action==='selectScope'){
      resetTools()
      selection=new Set(k?[k]:[])
      lens='product'
      focus=''
      home()
      return
    }
    if(action==='finishScope'&&selection){
      const goals=[...selection]
      resetTools()
      home()
      newProgram(goals)
      return
    }
    if(action==='scrub'){resetTools();scrubbing=true;home();return}
    if(['span','checkpoint','lens','detail'].includes(action))resetTools()
    mapAction(action,k)
    if(action==='journey'||action==='unfocus'){focus=k;home()}
    if(action==='choose'||action==='chooseJourney'){
      const start=action==='choose'
      show(start?'What should improve?':'All journeys',many(account.routes,r=>btn(r.name,start?'start':'journey',r.id,'ov-entry'))+(start?flex(btn('Select on map','selectScope','','border')+btn('All workflows','new')):''))
    }
    if(action==='start')newProgram(routeBy(k)?.goals||[])
    if(action==='story')story(Number(k))
    if(action==='history')historyPanel()
    if(action==='period')periodPanel()
    if(action==='span'){span=Number(k);daysBack=0;home()}
    if(action==='checkpoint'){saveLocal(localKey()+'.read',account.end);span=0;home()}
    if(action==='route')routeForm(routeBy(k))
  }
