  let book,at,account,focus='',span=7,daysBack=0
  let selection=null,areaId='',portfolio=[]
  function resetTools(){
    selection=null
  }
  const routeBy=id=>account.routes.find(j=>j.id===id)
  const pointers=new Map()
  const symbols={
    fit:'M3 9V4h5 M16 4h5v5 M21 15v5h-5 M8 20H3v-5 M8 12h8 M12 8v8',
    minus:'M5 12h14',plus:'M5 12h14 M12 5v14',
    search:'M16 16l5 5 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
    layers:'m12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
    box:'M3 6h7l2 2h9v12H3z M3 10h18',
    time:'M4 10a8.5 8.5 0 1 1 1 7 M4 4v6h6 M12 7v5l3 2',
    map:'M5 6l12 12 M5 6L5 18 M5 6l14-1 M8 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M7 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M21 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M20 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    done:'m5 12 4 4L19 6',running:'M5 13h3l3-9 3 16 3-9 3 1',play:'M8 5 19 12 8 19Z',review:'M12 4v10 M12 18v1',
    back:'m10 5-7 7 7 7 M4 12h16',arrow:'M5 19 19 5 M7 5h12v12',
    menu:'M5 6h14M5 12h14M5 18h14',down:'m6 9 6 6 6-6'
  }
  const icon=name=>'<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+symbols[name]+'"/></svg>'
  const tool=(glyph,action,label,k='',visible=false,cls='')=>'<button type="button" class="mp-tool '+cls+'" data-do="'+action+'" data-key="'+html(k)+'" aria-label="'+html(label)+'" title="'+html(label)+'">'+icon(glyph)+(visible?'<span>'+html(label)+'</span>':'')+'</button>'
  let cam=null,container,cameraLayer,observer,model,layout,bounds,animation,colors,ctx,events,localReport
  let absent=null,inspect=null,visible,captionKey='',tickKey='',lookback=30
  window.matchMedia?.('(prefers-color-scheme:dark)')?.addEventListener?.('change',()=>{if(container?.isConnected){colors=readPalette();applyCamera()}})
  const areaBy=k=>portfolio.find(a=>a.id===k)
  const activeArea=()=>areaBy(areaId)
  const reduce=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const when=e=>book?displayDate(e.index):account.date(e.time)
  const offsetNow=()=>book?Date.parse(frameNow().time):account.through
  const periodStart=()=>book?lookback?Math.floor(offsetNow()/86400000)*86400000-(lookback-1)*86400000:offsetNow():account.start
  function refreshGraph(){
    const after=span===0?read(localKey()+'.read',0):0
    account=returnModel(p,w,areas,{days:span||7,after,daysBack})
    localReport=daysBack?returnModel(p,w,areas,{days:span||7,after}):account
    if(focus&&!routeBy(focus))focus=''
    portfolio=areaGraph(M.productAreas(p,w,areas),areas,account)
    events=changeIndex(book,localReport,areas)
  }
  function toolbar(brand){
    return '<div class="ov-bar mp-global"><div class="mp-brand">'+brand+'</div><div class="mp-actions">'+
      tool('layers','allRoutes','Journeys','',true)+tool('box','programs','Programs','',true)+
      tool('search','find','Search map')+tool('menu','menu','Workspace')+
      '</div><span role="status" id="ov-status"></span></div>'
  }
  function dateText(){
    return account.date(account.through)+(account.live&&!daysBack?' · Now':'')
  }
  function timelineBar(){
    if(book)return editionBar()
    const r=account
    const ticks=Array.from({length:span||1},()=>'<i></i>').join('')
    return '<div class="mp-timebar">'+btn(span?r.date(r.start):'Since review','period','','mp-start')+
      '<div class="mp-track"><div class="mp-ticks" aria-hidden="true">'+ticks+'</div>'+
      '<input type="range" id="mp-scrub" min="1" max="'+(span||1)+'" value="'+(span-daysBack||1)+'" aria-label="Show changes through" aria-valuetext="'+dateText()+'" '+(span?'':'disabled')+'></div>'+
      '<button id="mp-day" data-do="period">'+dateText()+' '+icon('down')+'</button>'+
      btn('Latest','latest','','','id="ed-last" '+(daysBack?'':'disabled'))+'</div>'
  }
  function landing(mast){
    const edge=tool('minus','out','Zoom out')+tool('fit','fit','Fit map')+tool('plus','in','Zoom in')
    return '<div class="mp-frame">'+mast+(error?issue(error):'')+'<div class="mp-map">'+
      '<div id="mp-viewport" tabindex="0" aria-label="Product map. Drag to pan. Scroll, pinch, or click to explore. Press zero to fit.">'+
      '<canvas id="mp-lines" aria-hidden="true"></canvas><div id="mp-world"></div><div id="mp-surfaces"></div></div>'+
      '<div id="mp-caption"></div><div id="mp-evidence"></div>'+
      '<div class="mp-bottom"><div id="mp-key"></div><div class="mp-timebox"><div id="mp-scope"></div>'+timelineBar()+'</div>'+
      '<div class="mp-zoom">'+edge+'</div></div></div></div>'
  }
  const changeLabel=e=>e.pull?'PR #'+e.pull:e.head?short(e.head):e.state
  const chain=n=>n?[...chain(n.parent),n]:[]
  const matchesRoute=n=>!focus||n.goals.some(k=>routeBy(focus)?.goals.includes(k))
  function buildSpace(preserve=false){
    const W=container.clientWidth,H=container.clientHeight
    if(!W||!H)return
    stopCamera()
    const old=preserve&&inspect,prev=bounds,wasFit=cam&&layout&&cam.z===layout.base&&cam.x===bounds.cx&&cam.y===bounds.cy
    if(!preserve||!book)absent=null
    const prior=absent?.node||surfaceNode(old)
    const scrollTop=absent?.scrollTop||boards.get(prior?.key)?.el.querySelector('.sc-scroll')?.scrollTop||0
    model=depthMap(portfolio,areas,events,account,{hub:book?.hub,head:p.head,through:offsetNow(),start:periodStart()})
    model.screens=model.nodes.filter(n=>n.page)
    for(const n of model.screens){
      n.visual=screenHistory(book,n.page,W<=600?'phone':'desktop',selectedVariant(n.page))
      if(n.visual){
        const changed=[...n.visual.ids].some(i=>i<=at&&Date.parse(book.frames[i].time)>=periodStart())
        if(!n.work.length)n.state=changed?'changed':'quiet'
      }
    }
    resetBoards()
    const h=Math.max(200,H-(W<=900?178:108))
    layout=placeDepth(model,W,h)
    const {left,top}=container.getBoundingClientRect()
    colors=readPalette()
    bounds={left,top,W,H,h,cx:W/2,cy:h/2+(W<=900?40:19)}
    const canvas=$('mp-lines'),dpr=Math.min(2,window.devicePixelRatio||1)
    canvas.width=Math.round(W*dpr)
    canvas.height=Math.round(H*dpr)
    ctx=canvas.getContext('2d')
    ctx?.scale(dpr,dpr)
    if(!cam||wasFit){
      selectedKey=''
      cam=overviewCamera()
    }else if(preserve){
      // Preserve the user's framing across timeline changes. If the visible
      // anchor moves, keep it at the same pixel instead of centering it.
      const match=prior&&matchScreen(model.screens,prior)
      if(book&&prior&&!match){
        absent??={node:prior,scrollTop,file:!!old.file,selected:!!selectedKey}
        selectedKey=''
      }
      if(match){
        const fileSelected=absent?absent.file:!!old.file
        if(absent?.selected||selectedKey)selectedKey=fileSelected&&match.children.length===1?match.children[0].key:match.key
        match.preferredGoal=prior.preferredGoal||prior.goals[0]
        match.scrollTop=scrollTop
        absent=null
      }
      const anchor=match?prior:!absent&&old&&chain(old).reverse().find(n=>model.byKey.has(n.key))
      const next=match||(anchor&&model.byKey.get(anchor.key))
      // A screen board sits midway between the page and its source. New
      // change branches can move the source to the other side on a scrub.
      const center=n=>match&&prior.board&&n.children.length===1?(n.x+n.children[0].x)/2:n.x
      cam={z:cam.z,x:cam.x+(W-prev.W)/2+(anchor?center(anchor)-center(next):0)*cam.z,
        y:cam.y+(H-prev.H)/2+(anchor?anchor.y-next.y:0)*cam.z}
      if(!model.byKey.has(selectedKey))selectedKey=''
    }
    inspect=null
    captionKey=tickKey=''
    cameraLayer.innerHTML=model.nodes.map(n=>{
      const intro=n.kind==='change'?when(n.change)+' · '+changeLabel(n.change):n.kind==='file'?'Source file':''
      const state=n.work.length?(account.demo?'Example work':'In progress'):n.recent.length?when(n.recent.at(-1)):''
      const tag=n.level<2&&state?'<small>'+html(state)+'</small>':''
      return '<button hidden type="button" data-do="dive" data-key="'+html(n.key)+'" data-kind="'+n.kind+'" data-state="'+n.state+
        '" aria-label="'+html([n.label,intro,state].filter(Boolean).join(' · '))+'" title="'+html(n.file||n.label)+'">'+
        '<span>'+(intro?'<em>'+html(intro)+'</em>':'')+'<b>'+html(n.label)+'</b>'+tag+'</span></button>'
    }).join('')
    model.nodes.forEach((n,i)=>{n.el=cameraLayer.children[i]})
    if(!model.nodes.length)cameraLayer.innerHTML='<div class="empty-map">'+title('No mapped workflows')+flex(btn('Identify workflows','mapping','','primary')+btn('View sources','inventory'))+'</div>'
    if(book)syncEdition()
    applyCamera()
  }
  function overviewCamera(){return {x:bounds.cx,y:bounds.cy,z:layout.base}}
  function target(n){
    const screen=surfaceNode(n)
    if(screen){
      const z=layout.levels[3],pair=screen.children.length===1?screen.children[0]:null
      const {W,H}=bounds
      const {h}=screenSize(W,H)
      const y=Math.max(W<=900?99:90,(H-h-(W<=900?96:70))/2)
      return {z,x:bounds.cx-(pair?(pair.x+screen.x)/2:screen.x)*z,y:y-screen.y*z}
    }
    const z=layout.levels[n.level+1]
    // Leave room above the cluster for the location and below for the time axis.
    let x=bounds.cx,y=bounds.cy+(bounds.W<=900?30:10)
    if(bounds.W<750&&n.level===0)y+=bounds.H<545?24:37
    if(bounds.W<750&&n.level===1)y+=25
    if(bounds.W<750&&n.level===2)y-=20
    if(n.kind==='file')y=Math.max(136,bounds.cy-52)
    return {z,x:x-n.x*z,y:y-n.y*z}
  }
  const smooth=t=>t*t*(3-2*t)
  const progress=(z,a,b)=>smooth(clamp((z-a)/(b-a),0,1))
  let motion=null,queued=null,selectedKey=''
  const minimumZoom=()=>Math.min(.48,layout.base)
  const maximumZoom=()=>layout.levels.at(-1)
  function stopCamera(lock=true){
    if(lock)lockBoards()
    if(animation!=null)cancelAnimationFrame(animation)
    animation=motion=queued=null
  }

  // Only an explicit navigation command can frame a node or fit the map.
  function fly(to,ms=410){
    stopCamera()
    if(reduce()||ms===0){cam=to;applyCamera();return}
    const from=cam,begin=performance.now()
    function frame(time){
      const t=clamp((time-begin)/ms,0,1)
      const k=smooth(t)
      const z=from.z*(to.z/from.z)**k
      const mix=Math.abs(to.z-from.z)<.0001?k:(z-from.z)/(to.z-from.z)
      cam={z,x:from.x+(to.x-from.x)*mix,y:from.y+(to.y-from.y)*mix}
      if(t<1)animation=requestAnimationFrame(frame)
      else {cam=to;animation=null}
      applyCamera()
    }
    animation=requestAnimationFrame(frame)
  }
  function navigate(key,advance=false){
    if(sheet.open)sheet.close()
    absent=null
    const node=model.byKey.get(key)
    if(!node)return
    if(focus&&!matchesRoute(node))focus=''
    if(advance&&node.kind==='file'&&node===inspect&&!surfaceNode(node)){
      const link=$('mp-evidence').querySelector('a,button')
      if(link)link.focus()
      return
    }
    const screen=surfaceNode(node)
    if(screen)screen.preferredGoal=screen.goals[0]
    selectedKey=key
    if(document.activeElement?.closest?.('#mp-world'))container.focus({preventScroll:true})
    const to=target(node)
    if(cam.z===to.z&&cam.x===to.x&&cam.y===to.y){stopCamera();applyCamera()}
    else fly(to)
  }
  function zoomBack(){
    inspect?.parent?navigate(inspect.parent.key):zoomStep('fit')
  }
  function zoomStep(action){
    absent=null
    if(action==='fit'){
      selectedKey=focus=captionKey=tickKey=''
      fly(overviewCamera())
      return
    }
    scrollZoom(bounds.W/2,bounds.H/2,Math.log(1.46)*(action==='in'?1:-1),27)
  }
  // Multiple wheel events update one target. Never cancel/restart the frame
  // loop on the next tick. Each frame uses the latest pointer as its pivot.
  function scrollZoom(x,y,delta,tau){
    if(!delta||pointers.size)return
    absent=null
    if(!motion){
      stopCamera()
      motion={target:cam.z,velocity:0,time:performance.now()}
    }
    const target=clamp(motion.target*Math.exp(delta),minimumZoom(),maximumZoom())
    Object.assign(motion,{x,y,target,tau})
    if(animation==null)animation=requestAnimationFrame(scrollFrame)
  }
  function scrollFrame(now){
    const step=zoomFrame(cam,motion,reduce()?1000:clamp(now-motion.time,1,40),minimumZoom(),maximumZoom())
    cam=step.camera
    motion.time=now
    motion.velocity=step.velocity
    if(step.done)animation=motion=null
    else animation=requestAnimationFrame(scrollFrame)
    applyCamera()
  }
  // Direct manipulation is one-to-one. Paint once per frame, even when
  // both fingers emit several events before the next display refresh.
  function gestureCamera(next){
    absent=null
    queued=next
    if(animation==null)animation=requestAnimationFrame(()=>{
      animation=null
      cam=queued
      queued=null
      applyCamera()
    })
  }
  function readPalette(){
    const css=getComputedStyle(container)
    return Object.fromEntries(['trace','changed','active','quiet','paper','ink','dot'].map(k=>[k,css.getPropertyValue('--'+k).trim()]))
  }
  // One tiny tile per frame. Subdivide by fading in the three intermediate
  // dots. Existing dots stay exactly on the grid as each octave rolls over.
  let tile
  function drawGrid(x,y,z,W,H){
    const log=Math.log2(z),pitch=22*2**(log-Math.floor(log))
    if(!tile){
      tile=document.createElement('canvas')
      tile.width=tile.height=96
    }
    const ink=tile.getContext('2d')
    ink.clearRect(0,0,96,96)
    ink.fillStyle=colors.dot
    const dot=(x,y)=>{ink.beginPath();ink.arc(x,y,96/pitch,0,2*Math.PI);ink.fill()}
    ink.globalAlpha=1
    dot(24,24)
    ink.globalAlpha=progress(pitch,26,44)
    dot(72,24);dot(24,72);dot(72,72)
    const dx=x%pitch-pitch/4,dy=y%pitch-pitch/4
    ctx.save()
    ctx.translate(dx,dy)
    ctx.scale(pitch/96,pitch/96)
    ctx.fillStyle=ctx.createPattern(tile,'repeat')
    ctx.fillRect(-192,-192,W*96/pitch+384,H*96/pitch+384)
    ctx.restore()
  }
  function applyCamera(){
    const {z,x,y}=cam,{W,H,h,cx,cy}=bounds,{nodes,hub}=model
    const {levels}=layout,small=W<750
    const detail=levels.slice(1).filter(l=>z>=l*.68).length
    const tier=Math.min(3,detail)
    for(const n of nodes){
      n.sx=n.x*z+x;n.sy=n.y*z+y
      n.distance=Math.hypot(n.sx-cx,n.sy-cy)
      n.onscreen=n.sx>=0&&n.sx<=W&&n.sy>=0&&n.sy<=H-52
      n.rel=z/levels[n.level]
      const part=n.rel
      const available=n.level===1&&W>=1040&&h>=450&&portfolio.length<10
      n.alpha=n.level===0?1:progress(part,.065,.22)
      n.labelAlpha=n.level===0?1:available?progress(part,.12,.27):progress(part,.43,.79)
      n.size=n.level===0?(small?13:16)+(n.hub?4:0):2+progress(part,.14,1)*(small?9:11)
      if(n.level===1&&available){n.size=Math.max(n.size,6);n.labelAlpha=Math.max(.9,n.labelAlpha)}
      if(small&&n.level===1)n.alpha*=.52+.48*progress(part,.4,.9)
      if(!matchesRoute(n))n.alpha*=.21
    }
    projectBoards()
    // Observation only. Never derive a camera position or choose a child
    // from proximity, activity or a zoom threshold.
    const chosen=model.byKey.get(selectedKey)
    const selecting=chosen&&animation!=null&&!motion&&!pointers.size
    const held=chosen&&(chosen.onscreen||chosen.board)&&detail>=(surfaceNode(chosen)?3:chosen.level+1)
    if(!selecting&&!held)selectedKey=''
    const candidates=detail?nodes.filter(n=>n.onscreen&&n.level===detail-1&&matchesRoute(n)):[]
    // At high zoom a preview can fill the view while its dot is offscreen.
    if(detail>=3&&!candidates.length)candidates.push(...model.screens.filter(n=>n.board))
    inspect=absent?null:held?chosen:candidates.length===1?candidates[0]:null
    areaId=inspect?.area.id||''
    visible=visibleEvents(nodes,tier,W,H-52,routeBy(focus))
    const screen=absent?.node||surfaceNode(inspect)
    if(screen?.visual&&(screen.board||absent)){
      visible.visual=screen.visual
      visible.ids=screen.visual.ids
      visible.name=screen.label
    }
    if(ctx){
      ctx.clearRect(0,0,W,H)
      drawGrid(x,y,z,W,H)
      function wire(a,b,main=false){
        if(!a||!b||b.alpha<.02)return
        if(Math.max(a.sx,b.sx)<-40||Math.min(a.sx,b.sx)>W+40||Math.max(a.sy,b.sy)<-40||Math.min(a.sy,b.sy)>H+40)return
        const dx=b.sx-a.sx,dy=b.sy-a.sy
        const c=main?.09:.085
        const k=(dy>0?1:-1)*Math.min(36,Math.hypot(dx,dy)*c)
        const highlighted=!main&&b.state!=='quiet'
        ctx.globalAlpha=(highlighted?.75:main?.66:.5)*Math.min(a.alpha,b.alpha)
        ctx.lineWidth=main?1.45:1.1
        ctx.strokeStyle=highlighted?colors[b.state]:colors.trace
        ctx.beginPath();ctx.moveTo(a.sx,a.sy)
        ctx.bezierCurveTo(a.sx+dx*.38,a.sy+dy*.18+k,b.sx-dx*.34,b.sy-dy*.16-k,b.sx,b.sy)
        ctx.stroke()
      }
      for(const n of nodes){
        if(n===hub)continue
        wire(n.parent||hub,n,n.level===0)
      }
      if(focus){
        const path=routeBy(focus).goals.map(k=>model.byKey.get('w:'+k)).filter(Boolean)
        ctx.setLineDash([4,6])
        ctx.strokeStyle=colors.ink;ctx.lineWidth=1.35;ctx.globalAlpha=.7
        ctx.beginPath()
        path.forEach(n=>ctx.lineTo(n.sx,n.sy))
        ctx.stroke();ctx.setLineDash([])
      }
      for(const n of nodes){
        if(n.alpha<.02||n.sx< -38||n.sx>W+38||n.sy< -38||n.sy>H+38)continue
        const r=n.size,lit=n.state!=='quiet',color=colors[n.state]
        const circle=(radius,fill,alpha,stroke,width=1.35)=>{
          ctx.globalAlpha=n.alpha*alpha
          ctx.beginPath()
          ctx.arc(n.sx,n.sy,radius,0,Math.PI*2)
          if(fill){ctx.fillStyle=fill;ctx.fill()}
          if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
        }
        if(lit)circle(r*1.83,color,.095)
        if(lit||n.level===0||n===inspect)circle(r*1.32,color,lit?.15:.078)
        const ring=progress(r,2.5,6)
        if(ring<1)circle(r,color,.84*(1-ring))
        if(ring>0){
          circle(r,colors.paper,ring,color,lit?2:1.35)
          circle(r*(lit?.64:.47),color,ring*(lit?1:.8))
          if(n.work.length&&n.recent.length)circle(r+4,null,1,colors.changed,1.7)
          if(n.hub)circle(r+4,null,.45,color,1)
        }
        if(selection?.size&&n.goals.some(k=>selection.has(k)))circle(r+5,null,1,colors.ink,2)
      }
      ctx.globalAlpha=1
    }
    positionLabels(small)
    placeBoards()
    renderContext()
    renderTicks()
  }
  function positionLabels(small){
    const {W,H}=bounds
    const labels=model.nodes.filter(n=>n.onscreen&&n.labelAlpha>.015)
    const boxes=labels.map(n=>({x:n.sx-n.size,y:n.sy-n.size,w:n.size*2,h:n.size*2,n}))
    boxes.push({x:0,y:H-72,w:W,h:72})
    if(W<=900)boxes.push({x:W-125,y:H-121,w:125,h:49})
    if(inspect&&small)boxes.push({x:0,y:0,w:W,h:86})
    const overlaps=(a,b)=>a.x<b.x+b.w+3&&b.x<a.x+a.w+3&&a.y<b.y+b.h+3&&b.y<a.y+a.h+3
    labels.sort((a,b)=>a.level-b.level||b.recent.length-a.recent.length||a.distance-b.distance)
    const live=new Set(labels)
    for(const n of model.nodes)if(!live.has(n)&&!n.el.hidden)n.el.hidden=true
    for(const n of labels){
      const el=n.el,main=n.level===0||n===inspect,stage=n.level===1
      const font=main?(small?16:20):stage?(small?13:14):small?12:14
      const max=main?(small?114:210):n.kind==='change'||n.kind==='file'?(small?134:195):(small?111:163)
      if(!n.metrics)n.metrics={}
      const weight=main?'600 ':'500 '
      if(!n.metrics[weight]){
        if(ctx)ctx.font=weight+font+'px system-ui,sans-serif'
        n.metrics[weight]=ctx?.measureText(n.label).width||n.label.length*font*.61
      }
      const width=Math.min(max,Math.max(n.level<2&&n.state!=='quiet'?65:n.kind==='change'?102:n.kind==='file'?82:30,Math.ceil(n.metrics[weight]+9)))
      const lines=Math.max(1,Math.ceil(n.metrics[weight]/width))
      const meta=n.kind==='file'||n.kind==='change'||n.level<2&&n.state!=='quiet'
      const height=(font*1.23)*Math.min(lines+Number(lines>1),3)+(meta?16:0)
      const gap=n.size+(main&&small&&!inspect?19:main?10:7)
      const pref=n.preferred||(n.level===0?'bottom':n.placement||'bottom')
      let chosen,adjust=0,brief=false
      // Try moving the whole label before shortening a crowded revision to
      // its dated identifier. The node still has its full accessible name.
      search:for(const condensed of n.kind==='change'?[false,true]:[false]){
        const w=condensed?100:width,h=condensed?16:height
        const positions={bottom:[-w/2,gap],top:[-w/2,-h-gap],left:[-gap-w,-h/2],right:[gap,-h/2]}
        for(const delta of [0,-16,16,-31,31]){
          for(const side of unique([pref,'bottom','top','left','right'])){
            const [left,top]=positions[side]
            if(delta&&side!=='top'&&side!=='bottom')continue
            const box={x:n.sx+left+delta,y:n.sy+top,w,h,n}
            if(box.x<2||box.y<2||box.x+w>W-2||box.y+h>H-51||boxes.some(b=>b.n!==n&&overlaps(b,box)))continue
            chosen=side;adjust=delta;brief=condensed;boxes.push(box);break search
          }
        }
      }
      if(chosen)n.preferred=chosen
      if(el.hidden)el.hidden=false
      const style=el.style
      const cls='mp-point '+(main?'major ':'')+(brief?'brief ':'')+(chosen||'unlabeled')
      if(n.lastClass!==cls){
        el.className=n.lastClass=cls
        style.setProperty('--font',font+'px')
        style.setProperty('--width',(brief?100:width)+'px')
      }
      if(n.lastGap!==gap){n.lastGap=gap;style.setProperty('--gap',gap+'px')}
      if(n.shift!==adjust){n.shift=adjust;style.setProperty('--shift',adjust+'px')}
      style.transform='translate3d('+n.sx+'px,'+n.sy+'px,0)'
      const opacity=n.alpha*n.labelAlpha
      if(n.opacity!==opacity){n.opacity=opacity;style.opacity=opacity}
      const enabled=n.labelAlpha>.4&&matchesRoute(n)
      if(n.enabled!==enabled){
        n.enabled=enabled
        el.tabIndex=enabled?0:-1
        style.pointerEvents=enabled?'auto':'none'
      }
      if(selection)el.setAttribute('aria-pressed',n.goals.every(k=>selection.has(k))?'true':n.goals.some(k=>selection.has(k))?'mixed':'false')
    }
  }
  function renderContext(){
    const n=inspect
    const key=[n?.key,focus,selection?.size,!!selection,!!n?.work.length].join('/')
    if(captionKey===key)return
    captionKey=key
    const out=$('mp-caption'),details=$('mp-evidence')
    out.innerHTML=details.innerHTML=''
    if(selection){
      out.innerHTML=flex(tool('back','resetTools','Cancel','',true)+'<span id="mp-selected">'+(selection.size?stat(selection.size,'workflow'):'Pick areas or workflows')+'</span>'+tool('done','finishScope','Continue','',true))
      out.querySelector('[data-do="finishScope"]').disabled=!selection.size
      return
    }
    const route=routeBy(focus)
    const tracking=route?flex(tool('back','unfocus','End trace')+btn(route.name,'journey',route.id,'mp-route')):''
    if(absent){
      out.innerHTML=flex(btn('Fit map','fit','','mp-crumb'))
      details.innerHTML='<div class="mp-proof sc-gap">'+title(absent.node.label+' · '+displayDate(at))+
        sub('This screen is absent from the map at this revision. Scrub to another date to follow it.')+'</div>'
      return
    }
    if(!n){out.innerHTML=tracking;return}
    const parents=chain(n).filter((item,i,all)=>!book?.explored||item.label!==all[i+1]?.label)
    const trail=bounds.W<600?parents.slice(-2):parents
    const crumbs=tool('back','zoomBack','Up one level')+(trail.length===parents.length?btn(p.name,'fit','','mp-crumb'):'')+
      many(trail,(v,i)=>(i||trail.length===parents.length?'<span> / </span>':'')+btn(v.kind==='change'?changeLabel(v.change):v.label,'locate',v.key,'mp-crumb'))
    const journeys=account.routes.filter(j=>j.goals.some(k=>n.goals.includes(k)))
    const actions=(journeys.length?btn(stat(journeys.length,'related journey'),'linked',n.key,'mp-action'):'')+
      (n.level<2?btn('Start program',n.kind==='area'?'areaProgram':'new',n.goals.length===1&&n.kind!=='area'?n.goals[0]:n.area.id,'mp-action'):'')+
      (n.kind==='area'?btn('Edit area','organize',n.area.id,'mp-action'):n.kind==='workflow'?btn('Details','inspectWorkflow',n.goals[0],'mp-action'):'')
    const last=n.past.at(-1)
    const link=last&&model.nodes.find(v=>v.kind==='change'&&v.change===last&&n.goals.includes(v.goals[0]))
    const recent=last&&link?btn((n.recent.length?'':'Last · ')+when(last)+' · '+last.title+'  ›','locate',link.key,'mp-update'):''
    const work=n.work[0]||n.review[0]
    const cue=work?btn((work.state==='Suggested check'?'Question':work.state)+' · '+work.text+(work.detail?' '+work.detail:''),work.task?'task':'linked',work.task||n.key,'mp-update review'):''
    out.innerHTML=tracking+'<div class="mp-trail">'+crumbs+'</div>'+
      (actions?'<div class="mp-links">'+actions+'</div>':'')+(n.level===0?recent+cue:n.level===1&&!n.children.length?recent+cue:'')
    if(!surfaceNode(n)&&(n.kind==='file'||n.kind==='change'))showEvidence(n,details)
  }
  function showEvidence(n,details){
    const e=n.change,rev=n.revision||e?.head
    const hash=/^[a-f0-9]{40}$/.test(rev||'')
    const base=p.repo&&/^[\w.-]+\/[\w.-]+$/.test(p.repo)?'https://github.com/'+p.repo+'/':''
    const ext=(path,name)=>'<a target="_blank" rel="noopener noreferrer" href="'+html(base+path)+'">'+html(name)+' ↗</a>'
    const blob=base&&hash&&n.file?ext('blob/'+rev+'/'+n.file.split('/').map(encodeURIComponent).join('/'),'View file'):''
    const git=base&&hash?ext('commit/'+rev,short(rev)):''
    const pr=base&&e?.pull?ext('pull/'+e.pull,'PR #'+e.pull):''
    const text=n.file?blob?fileLinkPlain(n.file):fileLink(n.file):''
    const flow=chain(n).find(x=>x.workflow)
    const pages=flow?.children.filter(x=>x.page)||[]
    const related=pages.length?btn('Workflow screens','screens',flow.key,'mp-action'):''
    details.innerHTML='<div class="mp-proof">'+(e?title(when(e)+' · '+e.state)+para(e.summary):'')+text+
      flex(blob+pr+git+related+
      (n.goals.length===1?btn('Start program','new',n.goals[0],'mp-action'):''))+'</div>'
  }
  function renderTicks(){
    const ids=visible.ids
    const single=new Set(visible.sources.map(n=>n.area.id)).size===1
    const scope=visible.name||routeBy(focus)?.name||(single?inspect?.label:'')||''
    const key=[scope,at,daysBack,...ids].join('|')
    if(tickKey===key)return
    tickKey=key
    const scrub=$('mp-scrub')
    const dots=root.querySelectorAll('.mp-ticks i')
    const active=account.tasks.some(t=>visible.sources.some(n=>n.work.includes(t)))
    const indexes=events.filter(e=>ids.has(e.index))
    const current=indexes.filter(e=>Date.parse(e.time)<=offsetNow()&&Date.parse(e.time)>=periodStart())
    dots.forEach((el,i)=>{
      const date=new Date(account.end)
      if(account.source.asOf)date.setTime(account.end-(span-1-i)*86400000)
      else date.setDate(date.getDate()-span+1+i)
      const selected=book?i===at:i===dots.length-1-daysBack
      const lit=book?ids.has(i):indexes.some(e=>!span||account.date(e.time)===account.date(date))
      const inRange=book?i<=at&&Date.parse(book.frames[i].time)>=periodStart():i<=dots.length-1-daysBack
      el.className=[lit?'has-change':'',selected?'cursor':'',active&&i===dots.length-1?'working':'',inRange?'in-window':''].join(' ')
    })
    const msg=visible.visual?displayDate(at)+' · '+(absent?'Screen unmapped':visible.visual.labels[at]):book?(ids.has(at)?marker():displayDate(at)+' · No matching change'):dateText()
    scrub.setAttribute('aria-valuetext',msg)
    const bar=root.querySelector('.mp-timebar')
    bar.dataset.label=msg
    const count=visible.visual?stat(ids.size,(visible.visual.mode==='phone'?'mobile':'desktop')+' change'):book&&indexes.length!==events.length?indexes.length+' of '+events.length+' changes':stat(indexes.length,'change')
    const range=book?displayDate(0)+' – '+displayDate(events.length-1):''
    $('mp-scope').textContent=(scope?scope+' · ':'')+(book?count+' · '+range:count+' in window')
    bar.title=visible.visual?'Green dots mark differences between consecutive captures of this screen.':book?'Green dots mark changes in view. Gray dots are other revisions.':'Changes in the current view'
    $('mp-key').innerHTML=visible.visual?(ids.has(at)?'<span class="changed">Screen changed</span>':''):(current.length?'<span class="changed">'+(book?lookback?'Changed · '+lookback+'d':'Changed here':'Changed')+'</span>':'')+
      (active?'<span class="active">'+(account.demo?'Example work':'In progress')+'</span>':'')
  }
  function toggleScope(action,k){
    if(sheet.open||!selection||action!=='dive')return false
    const ids=model.byKey.get(k).goals
    const remove=ids.every(id=>selection.has(id))
    for(const id of ids)remove?selection.delete(id):selection.add(id)
    applyCamera()
    return true
  }
  function mountMap(){
    container=$('mp-viewport')
    cameraLayer=$('mp-world')
    buildSpace()
    const scrub=$('mp-scrub')
    scrub.oninput=()=>{
      if(book)return moveEdition(scrub.valueAsNumber)
      daysBack=span-scrub.valueAsNumber
      refreshGraph()
      $('mp-day').innerHTML=dateText()+' '+icon('down')
      $('ed-last').disabled=daysBack===0
      buildSpace(true)
    }
    if(book){
      const bar=scrub.closest('.mp-timebar')
      scrub.onpointermove=e=>{
        if(e.pointerType!=='mouse'||e.buttons)return
        const rect=scrub.getBoundingClientRect()
        const i=Math.round(clamp((e.clientX-rect.left-9)/(rect.width-18),0,1)*(events.length-1))
        bar.dataset.hover=''
        bar.dataset.label=displayDate(i)+' · '+(visible.visual?visible.visual.labels[i]:visible.ids.has(i)?events[i].title:'No matching change')
      }
      scrub.onpointerdown=scrub.onpointerleave=()=>{
        delete bar.dataset.hover
        bar.dataset.label=scrub.getAttribute('aria-valuetext')
      }
    }
    if(typeof ResizeObserver==='function'){
      observer=new ResizeObserver(()=>{
        if(!container.clientWidth||bounds?.W===container.clientWidth&&bounds?.H===container.clientHeight)return
        buildSpace(true)
      })
      observer.observe(container)
    }

    const point=e=>({x:e.clientX-bounds.left,y:e.clientY-bounds.top})
    const midpoint=()=>{
      const [a,b]=pointers.values()
      return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))}:{...a,d:1}
    }
    let start,trackpad
    container.addEventListener('click',e=>{
      if(shifted&&e.target.closest('.sc-board')){e.preventDefault();e.stopPropagation()}
    },true)
    container.addEventListener('pointerdown',e=>{
      if(e.button!==0||pointers.size>1||e.target.closest('.sc-active .sc-scroll'))return
      trackpad=null
      const editing=e.target.closest('input,select,textarea,[contenteditable=true]')
      if(editing&&e.pointerType!=='touch')return
      if(!pointers.size){
        if(queued)cam=queued
        stopCamera(false)
        shifted=false
      }
      pointers.set(e.pointerId,point(e))
      start={...midpoint(),camera:queued||cam,editing:editing&&pointers.size===1}
      if(pointers.size===2)shifted=true
    })
    container.addEventListener('pointermove',e=>{
      if(!pointers.has(e.pointerId))return
      pointers.set(e.pointerId,point(e))
      if(start.editing)return
      const to=midpoint()
      if(!shifted&&Math.hypot(to.x-start.x,to.y-start.y)<4)return
      shifted=true
      lockBoards()
      if(!container.hasPointerCapture(e.pointerId)){
        try{container.setPointerCapture(e.pointerId)}
        catch(error){if(error.name!=='NotFoundError')throw error}
      }
      container.classList.add('mp-dragging')
      const z=start.camera.z*to.d/start.d
      const next=zoomAt(start.camera,start.x,start.y,z,to.x-start.x,to.y-start.y,minimumZoom(),maximumZoom())
      gestureCamera(next)
      if(z!==next.z)start={...to,camera:next}
    })
    const stop=e=>{
      if(!pointers.delete(e.pointerId))return
      if(pointers.size)start={...midpoint(),camera:queued||cam}
      else {
        container.classList.remove('mp-dragging')
        setTimeout(()=>{if(!pointers.size)shifted=false},50)
      }
    }
    for(const event of ['pointercancel','pointerup'])container.addEventListener(event,stop)
    container.addEventListener('lostpointercapture',e=>{if(e.target===container)stop(e)})
    container.addEventListener('pointerleave',e=>{if(!container.hasPointerCapture(e.pointerId))stop(e)})
    // A breadcrumb appearing under the pointer must not interrupt a wheel
    // gesture. Bottom controls and intentionally active frames keep native input.
    container.parentElement.addEventListener('wheel',e=>{
      if(e.target.closest('.mp-bottom,input[type=range],select')||!e.ctrlKey&&e.target.closest('.sc-active .sc-scroll'))return
      e.preventDefault()
      if(trackpad)return
      const {x,y}=point(e)
      const delta=zoomDelta(e.deltaY,e.deltaMode,e.ctrlKey)
      scrollZoom(x,y,delta,e.ctrlKey?11:Math.abs(delta)<.09?14:23)
    },{passive:false})
    // Safari can send a native trackpad pinch instead of Ctrl+wheel. Touch
    // pinches already have pointer IDs and must not get applied twice.
    const map=container.parentElement
    map.addEventListener('gesturestart',e=>{
      if(e.target.closest('.mp-bottom'))return
      e.preventDefault()
      if(pointers.size||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return
      stopCamera()
      trackpad={...point(e),camera:cam}
    },{passive:false})
    map.addEventListener('gesturechange',e=>{
      if(!trackpad)return
      e.preventDefault()
      const {x,y,camera}=trackpad
      if(e.scale>0)gestureCamera(zoomAt(camera,x,y,camera.z*e.scale,0,0,minimumZoom(),maximumZoom()))
    },{passive:false})
    map.addEventListener('gestureend',()=>{trackpad=null})
    container.addEventListener('keydown',e=>{
      if(e.target.closest('.sc-active .sc-scroll,input,textarea,select,[contenteditable=true]'))return
      if(['+','=','-','0'].includes(e.key))zoomStep(e.key==='0'?'fit':e.key==='-'?'out':'in')
      else if(e.key.startsWith('Arrow')){
        const c=queued||cam
        stopCamera()
        gestureCamera({...c,x:c.x+(e.key==='ArrowRight'?-50:e.key==='ArrowLeft'?50:0),
          y:c.y+(e.key==='ArrowDown'?-50:e.key==='ArrowUp'?50:0)})
      }else return
      e.preventDefault()
    })
  }
  function portfolioPanel(){
    show('Product areas',sub(p.reading?.purpose||p.purpose||p.name)+
      many(portfolio,a=>flex(btn(a.name,'productArea',a.id,'ov-entry')+btn('Edit','organize',a.id),'pa-line'))+
      flex(btn('New area','organize','','border')+btn('All workflows','all')+btn('Map with an agent','mapping'))+
      sub(account.source.scope||'Local changes and tracked work. Confirm publication separately.'))
  }
  function organize(a){
    if(!areas.length)return goalForm()
    show(a?'Edit product area':'New product area',form('organize',a?.id,field('Area name','name',a?.name,'text','A name your team uses')+
      title('Workflows')+sub('Selected workflows move into this area. Their journeys, sources and programs stay linked. Empty areas disappear.')+
      pick('goals',areas,a?.goals||[]),'Save area'))
  }
  function grouping(m,fields){
    const ids=fields.getAll('goals')
    if(!ids.length)throw Error('Pick at least one workflow.')
    const target=m.id||'area-'+crypto.getRandomValues(new Uint32Array(2)).join('')
    const chosen={id:target,name:m.name,goals:ids}
    const groups=portfolio.filter(a=>!a.fallback||a.id===target||!portfolio.some(x=>!x.fallback)).map(a=>{
      if(a.id===target)return chosen
      return {id:a.id,name:a.name.slice(0,50),goals:a.goals.filter(k=>!ids.includes(k))}
    }).filter(a=>a.goals.length)
    if(!m.id)groups.push(chosen)
    return groups
  }
  function controls(){
    show('Workspace',flex(btn('New program','beginProgram','','primary')+btn('Programs','programs')+btn('Plan & settings','settings','','border'))+
      title('Organize')+flex(btn('Product areas','portfolio')+btn('New area','organize')+btn('All workflows','all')+btn('Journeys','allRoutes'))+
      flex((model.screens.some(recordedHere)?btn('Recorded screens','recorded'):'')+btn('Sources','inventory')+btn('Design system','ui')+btn('Map with an agent','mapping'))+
      title('Reading the map')+sub('Zoom under the pointer or pinch anywhere. Drag to pan. Select a node to frame it. At a recorded screen, scrub to see how the interface changed. Press 0 to fit the map.')+
      sub('Green marks a change in the selected period. Blue marks ongoing work. The timeline follows what is in view. Select the date to inspect history.')+
      sub((account.partial?'History is partial. ':'')+(account.source.scope||'Missing activity does not establish inactivity.'))+
      '<a href="https://github.com/nicholasswanson/aviator-oss" target="_blank" rel="noreferrer">Get the source ↗</a>')
  }
  function beginProgram(){
    if(focus)return newProgram(routeBy(focus)?.goals||[])
    if(areaId)return newProgram(activeArea().goals)
    if(!portfolio.length)return newProgram()
    show('New program',title('Start in a product area')+many(portfolio,a=>btn(a.name,'areaProgram',a.id,'ov-entry'))+
      flex(btn('Select on map','selectScope','','border')+btn('Choose workflows','new')+btn('Journeys','index')))
  }
  const recordedHere=n=>!!captureSource(n.page.capture,bounds.W<=600?'phone':'desktop')
  function recordedScreens(){
    const seen=new Set()
    const start=n=>book.goals[n.goals[0]]?.from||0
    const nodes=model.screens.slice().sort((a,b)=>start(a)-start(b)).filter(n=>{
      const key=book.explored?n.page.id:n.page.file
      if(!recordedHere(n)||seen.has(key))return false
      seen.add(key)
      return true
    })
    show('Recorded screens',sub(displayDate(at)+' · Choose a screen and drag the timeline to compare revisions.')+
      many(nodes,n=>btn(n.label+' · '+(book.explored?n.page.url:n.parent.label),'locate',n.key,'ov-entry')))
  }
  function searchMap(){
    const evidence=model.nodes.filter(n=>n.kind==='change'||n.file||n.page)
    show('Find on map','<label class="ov-field">Areas, workflows, journeys, screens, files and revisions<input type="search" id="mp-search" placeholder="Search by name"></label>'+
      (model.screens.some(recordedHere)?btn('Recorded screens','recorded','','border'):'')+
      '<div id="mp-results">'+many(portfolio,a=>btn(a.name,'productArea',a.id,'ov-entry'))+many(account.routes,j=>btn(j.name,'journey',j.id,'ov-entry'))+
      many(areas,d=>btn(d.topic?d.topic+' · '+d.name:d.name,'area',d.id,'ov-entry'))+many(activated(),programRow)+
      many(evidence,n=>btn((n.page?n.label+' · '+(n.page.url||n.page.file):n.file||changeLabel(n.change)+' · '+n.label)+' · '+n.parent.label,'locate',n.key,'ov-entry'))+'</div>')
    const input=$('mp-search')
    input.oninput=()=>{
      for(const el of $('mp-results').children)el.hidden=!el.textContent.toLowerCase().includes(input.value.toLowerCase().trim())
    }
    input.focus()
  }
  const happened=()=>events.filter(e=>Date.parse(e.time)<=offsetNow())
  const journeyState=j=>journeySignals(j,account,happened())
  function indexPanel(n){
    const routes=account.routes.filter(j=>!n||j.goals.some(g=>n.goals.includes(g)))
    const rank=s=>s.attention.length?0:s.work.length?1:s.checks.length?2:s.plans.length?3:4
    const rows=routes.map(j=>({j,s:journeyState(j)})).sort((a,b)=>rank(a.s)-rank(b.s))
    const cards=rows.map(({j,s})=>{
      const last=s.recent[0]
      return '<button data-do="journey" data-key="'+html(j.id)+'" class="ov-entry journey-row">'+
        '<b>'+html(j.name)+'</b><strong class="'+(s.attention.length||s.checks.length?'caution':s.work.length?'doing':'')+'">'+html(s.status)+'</strong>'+
        '<small>'+html(last?when(last)+' · '+last.title:'No recorded change')+'</small>'+
        (s.work.length||s.plans.length?'<small>'+html(s.work.length?s.work[0].state+' · '+s.work[0].text:stat(s.plans.length,'plan'))+'</small>':'')+'</button>'
    })
    show(n?'Journeys through '+n.label:'Journeys',
      sub((book?'Through '+displayDate(at)+' · ':'')+'Health reflects known issues and tracked work. '+(account.live?'':'No live activity feed.'))+
      (cards.length?cards.join(''):sub('No journeys mapped here yet.'))+
      flex((n?btn('All journeys','allRoutes'):'')+btn('New journey','route','','border')+btn('All workflows','all')))
  }
  function showJourney(j){
    const s=journeyState(j)
    const linked=w.programs.filter(a=>!a.closed&&a.scope.some(k=>j.goals.includes(k)))
    const work=x=>box(title(x.state)+para(x.text)+(x.detail?sub(x.detail):'')+
      (x.task?btn('View task','task',x.task):x.program?btn('Open program','program',x.program):''))
    show(j.name,sub(j.outcome)+flex(btn('Trace on map','trace',j.id,'primary')+
      (book?btn('Simulations','simulate',j.id,'border'):'')+btn('Start program','start',j.id))+
      title(s.status)+many([...s.attention,...s.checks],work)+
      (s.work.length?many(s.work,work):sub(account.live?'No active work tracked.':'No current work confirmed. Agent activity is unavailable.'))+
      many(s.plans,work)+title('Recent changes')+(s.recent.length?many(s.recent.slice(0,6),e=>btn(when(e)+' · '+e.title,'eventNode',e.index,'ov-entry')):sub('No recorded change.'))+
      title('Path')+many(j.stages,(step,i)=>btn((i+1)+' · '+step.label,'area',step.goal,'ov-entry'))+
      (linked.length?title('Programs')+many(linked,programRow):'')+
      flex(btn('All journeys','allRoutes')+btn('Edit journey','route',j.id)))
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
      (daysBack?btn('Return to latest','latest','','border'):'')+
      sub(r.source.scope||'Checked against the local branch and tracked tasks. Git history alone cannot establish release.')+
      (r.partial?issue('Some history is unavailable.'): '')+
      (r.demo||!r.source.asOf&&!r.live?'':flex(btn('Mark reviewed through '+r.date(r.end),'checkpoint','','primary'))+sub('Saves this point in this browser. Nothing is approved.'))+
      (checkpoint?sub('Last marked '+new Date(checkpoint).toLocaleString()):'')+btn('Inspect history','history')+(p.journeys.length||p.timeline?btn('Inspect paths','detail'):''))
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
  function mapAction(action,k){
    if(action==='programs')show('Programs',flex(btn('New program','new','','primary')+btn('Select on map','selectScope','','border')+btn('Activity','activity'))+
      (book?savedEditions():'')+
      (activated().length?many(activated(),programRow):sub('Start from a journey or select workflows to brief an agent.'))+
      (w.programs.some(a=>a.closed)?btn('Completed programs','closed'):''))
  }
  function landscapeAction(action,k){
    if(['in','out','fit'].includes(action))zoomStep(action)
    if(action==='dive'||action==='locate')navigate(k,action==='dive')
    if(action==='zoomBack')zoomBack()
    if(action==='productArea')navigate('a:'+k)
    if(action==='menu')controls()
    if(action==='find')searchMap()
    if(action==='recorded')recordedScreens()
    if(action==='linked')indexPanel(model.byKey.get(k))
    if(action==='index'||action==='allRoutes')indexPanel()
    if(action==='screens')navigate(k)
    if(action==='journey')showJourney(routeBy(k))
    if(action==='eventNode'){
      const node=model.nodes.find(n=>n.kind==='change'&&n.change.index===Number(k))
      if(node)navigate(node.key)
    }
    if(action==='trace'||action==='unfocus'){
      focus=action==='trace'?k:''
      cam=null;home()
    }
    if(action==='resetTools'){resetTools();home();return}
    if(action==='selectScope'){
      selection=new Set(k?[k]:[])
      focus='';cam=null;home()
      return
    }
    if(action==='finishScope'&&selection){
      const goals=[...selection]
      resetTools()
      home()
      newProgram(goals)
      return
    }
    if(action==='latest'){daysBack=0;home();return}
    if(action==='portfolio')portfolioPanel()
    if(action==='organize')organize(areaBy(k))
    if(action==='areaProgram')newProgram(areaBy(k)?.goals||[])
    if(action==='beginProgram')beginProgram()
    if(['span','checkpoint','detail'].includes(action))resetTools()
    mapAction(action,k)
    if(action==='start')newProgram(routeBy(k)?.goals||[])
    if(action==='history')historyPanel()
    if(action==='period')periodPanel()
    if(action==='span'){span=Number(k);daysBack=0;home()}
    if(action==='checkpoint'){saveLocal(localKey()+'.read',account.end);span=0;daysBack=0;home()}
    if(action==='route')routeForm(routeBy(k))
  }
