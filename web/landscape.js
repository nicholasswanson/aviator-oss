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
  let cam=null,container,cameraLayer,observer,model,layout,bounds,animation,aim,ctx,events,localReport
  let inspect=null,visible,captionKey='',tickKey='',lookback=30
  window.matchMedia?.('(prefers-color-scheme:dark)')?.addEventListener?.('change',()=>{if(container?.isConnected)applyCamera()})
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
      '<canvas id="mp-lines" aria-hidden="true"></canvas><div id="mp-world"></div></div>'+
      '<div id="mp-caption"></div><div id="mp-evidence"></div>'+
      '<div class="mp-bottom"><div id="mp-key"></div><div class="mp-timebox"><div id="mp-scope"></div>'+timelineBar()+'</div>'+
      '<div class="mp-zoom">'+edge+'</div></div></div></div>'
  }
  const changeLabel=e=>e.pull?'PR #'+e.pull:e.head?short(e.head):e.state
  const firstChild=n=>n.children.find(c=>c.work.length)||n.children.slice().sort((a,b)=>
    (Date.parse(b.past.at(-1)?.time)||0)-(Date.parse(a.past.at(-1)?.time)||0))[0]
  const chain=n=>n?[...chain(n.parent),n]:[]
  const matchesRoute=n=>!focus||n.goals.some(k=>routeBy(focus)?.goals.includes(k))
  function buildSpace(preserve=false){
    const W=container.clientWidth,H=container.clientHeight
    if(!W||!H)return
    stopCamera();guide=null
    const old=preserve&&inspect
    model=depthMap(portfolio,areas,events,account,{hub:book?.hub,head:p.head,through:offsetNow(),start:periodStart()})
    const h=Math.max(200,H-(W<=900?178:108))
    layout=placeDepth(model,W,h)
    bounds={W,H,h,cx:W/2,cy:h/2+(W<=900?40:19)}
    const canvas=$('mp-lines'),dpr=Math.min(2,window.devicePixelRatio||1)
    canvas.width=Math.round(W*dpr)
    canvas.height=Math.round(H*dpr)
    ctx=canvas.getContext('2d')
    ctx?.scale(dpr,dpr)
    if(!cam)cam=overviewCamera()
    else if(old){
      const anchor=chain(old).reverse().map(n=>model.byKey.get(n.key)).find(Boolean)
      cam=anchor?target(anchor):overviewCamera()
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
  function stopCamera(){
    if(animation)cancelAnimationFrame(animation)
    animation=aim=null
  }
  function fly(to,ms=445){
    stopCamera()
    if(reduce()||ms===0){cam=to;applyCamera();return}
    const from=cam,begin=performance.now()
    aim=to
    function frame(time){
      const t=clamp((time-begin)/ms,0,1)
      const k=ms<200?1-(1-t)**3:smooth(t)
      const z=from.z*(to.z/from.z)**k
      const mix=Math.abs(to.z-from.z)<.0001?k:(z-from.z)/(to.z-from.z)
      cam={z,x:from.x+(to.x-from.x)*mix,y:from.y+(to.y-from.y)*mix}
      if(t<1)animation=requestAnimationFrame(frame)
      else {cam=to;animation=aim=null}
      applyCamera()
    }
    animation=requestAnimationFrame(frame)
  }
  function navigate(key,advance=false){
    if(sheet.open)sheet.close()
    let node=model.byKey.get(key)
    if(!node)return
    if(advance&&inspect===node&&node.children.length&&cam.z>=layout.levels[node.level+1]*.83)node=firstChild(node)
    if(focus&&!matchesRoute(node))focus=''
    if(advance&&node.kind==='file'&&node===inspect){
      const link=$('mp-evidence').querySelector('a,button')
      if(link)link.focus()
      return
    }
    guide=null
    if(document.activeElement?.closest?.('#mp-world'))container.focus({preventScroll:true})
    fly(target(node))
  }
  function zoomBack(){
    inspect?.parent?navigate(inspect.parent.key):zoomStep('fit')
  }
  function zoomStep(action){
    if(action==='fit'){guide=null;focus='';captionKey=tickKey='';fly(overviewCamera());return}
    zoomPoint(bounds.cx,bounds.cy,action==='in'?1.54:1/1.54,205)
  }
  // A single movement can span several levels. Remember the branch under
  // the pointer until it moves, then let the operator choose a different branch.
  // Stops are identical to click destinations, including on the way back out.
  let guide=null
  function zoomPath(c,x,y,hit){
    const dist=n=>Math.hypot(n.x*c.z+c.x-x,n.y*c.z+c.y-y)
    const shown=model.nodes.filter(n=>n.onscreen&&n.labelAlpha>.32&&matchesRoute(n))
    let current=hit||shown.sort((a,b)=>dist(a)-dist(b))[0]||inspect
    if(!current)return null
    let path=chain(current)
    while(current.children.length){
      current=firstChild(current)
      path.push(current)
    }
    const stops=[overviewCamera(),...path.map(target)]
    const around=stops.findIndex(v=>Math.abs(Math.log(v.z/c.z))<.06)
    if(around>=0)stops[around]=c
    else if(c.z<stops.at(-1).z)stops.push(c)
    return {x,y,path,stops:stops.sort((a,b)=>a.z-b.z)}
  }
  function zoomPoint(x,y,ratio,ms=118,dx=0,dy=0,hit=null){
    const c=ms&&aim?aim:cam
    const z=clamp(c.z*ratio,Math.min(.52,layout.base),layout.levels.at(-1))
    let to={z,x:x+dx-(x-c.x)*z/c.z,y:y+dy-(y-c.y)*z/c.z}
    if(Math.abs(ratio-1)>.00001){
      if(!guide||Math.hypot(guide.x-x,guide.y-y)>38)guide=zoomPath(c,x,y,hit)
      if(guide&&z>=layout.base){
        const stops=guide.stops
        const k=stops.findIndex(v=>v.z>=z)
        if(k<1)to=k===0?stops[0]:stops.at(-1)
        else {
          const a=stops[k-1],b=stops[k]
          const t=(z-a.z)/(b.z-a.z)
          // Interpolate in scale space. Screen-space easing here introduces drift.
          to={z,x:a.x+(b.x-a.x)*t+dx,y:a.y+(b.y-a.y)*t+dy}
        }
      }
    }else if(dx||dy)guide=null
    fly(to,ms)
  }
  function applyCamera(){
    const {z,x,y}=cam,{W,H,h,cx,cy}=bounds,{nodes,hub}=model
    const {levels}=layout,small=W<750
    // Subdivide the grid at octave boundaries, keeping existing dots fixed.
    const step=22*2**(Math.log2(z)-Math.floor(Math.log2(z)))
    container.style.backgroundSize=step+'px '+step+'px,'+(step/2)+'px '+(step/2)+'px'
    container.style.backgroundPosition=(x-step/2)+'px '+(y-step/2)+'px,'+(x-step/4)+'px '+(y-step/4)+'px'
    container.style.setProperty('--subgrid',progress(step,25,44))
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
    let candidates=nodes.filter(n=>n.onscreen&&n.level===detail-1&&matchesRoute(n))
    if(!candidates.length&&detail)candidates=nodes.filter(n=>n.onscreen&&n.level<detail&&matchesRoute(n))
    if(guide&&detail&&!candidates.length&&guide.path[detail]?.onscreen)candidates=[guide.path[detail]]
    const focal=guide?.path[detail-1]
    inspect=(focal?.onscreen&&matchesRoute(focal)?focal:null)||candidates.sort((a,b)=>a.distance-b.distance)[0]||null
    areaId=inspect?.area.id||''
    visible=visibleEvents(nodes,tier,W,H-52,routeBy(focus))
    if(ctx){
      ctx.clearRect(0,0,W,H)
      const css=getComputedStyle(container)
      const color=name=>css.getPropertyValue('--'+name).trim()
      const colors={trace:color('trace'),changed:color('changed'),active:color('active'),quiet:color('quiet'),paper:color('paper'),ink:color('ink')}
      function wire(a,b,main=false){
        if(!a||!b||b.alpha<.02)return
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
        if(!n.onscreen||n.alpha<.02)continue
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
        if(r>4){
          circle(r,colors.paper,1,color,lit?2:1.35)
          circle(r*(lit?.64:.47),color,lit?1:.8)
          if(n.work.length&&n.recent.length)circle(r+4,null,1,colors.changed,1.7)
          if(n.hub)circle(r+4,null,.45,color,1)
        }else circle(r,color,.84)
        if(selection?.size&&n.goals.some(k=>selection.has(k)))circle(r+5,null,1,colors.ink,2)
      }
      ctx.globalAlpha=1
    }
    positionLabels(small)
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
      if(ctx)ctx.font=(main?'600 ':'500 ')+font+'px system-ui,sans-serif'
      const width=Math.min(max,Math.max(n.level<2&&n.state!=='quiet'?65:n.kind==='change'?102:n.kind==='file'?82:30,Math.ceil((ctx?.measureText(n.label).width||n.label.length*font*.61)+9)))
      const lines=Math.max(1,Math.ceil((ctx?.measureText(n.label).width||0)/width))
      const meta=n.kind==='file'||n.kind==='change'||n.level<2&&n.state!=='quiet'
      const height=(font*1.23)*Math.min(lines+Number(lines>1),3)+(meta?16:0)
      const gap=n.size+(main&&small&&!inspect?19:main?10:7)
      const pref=n.level===0?'bottom':n.placement||'bottom'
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
      el.hidden=false
      el.className='mp-point '+(main?'major ':'')+(brief?'brief ':'')+(chosen||'unlabeled')
      el.style.cssText='transform:translate3d('+n.sx+'px,'+n.sy+'px,0);--font:'+font+'px;--gap:'+gap+'px;--width:'+(brief?100:width)+'px;--shift:'+adjust+'px;opacity:'+(n.alpha*n.labelAlpha)
      el.tabIndex=n.labelAlpha>.4&&matchesRoute(n)?0:-1
      el.style.pointerEvents=n.labelAlpha>.4?'auto':'none'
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
    if(!n){out.innerHTML=tracking;return}
    const parents=chain(n)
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
    if(n.kind==='file'||n.kind==='change'||n.page)showEvidence(n,details)
  }
  function showEvidence(n,details){
    const e=n.change,rev=n.revision||e?.head
    const hash=/^[a-f0-9]{40}$/.test(rev||'')
    const base=p.repo&&/^[\w.-]+\/[\w.-]+$/.test(p.repo)?'https://github.com/'+p.repo+'/':''
    const ext=(path,name)=>'<a target="_blank" rel="noopener noreferrer" href="'+html(base+path)+'">'+html(name)+' ↗</a>'
    const blob=base&&hash&&n.file?ext('blob/'+rev+'/'+n.file.split('/').map(encodeURIComponent).join('/'),'View file'):''
    const git=base&&hash?ext('commit/'+rev,short(rev)):''
    const pr=base&&e?.pull?ext('pull/'+e.pull,'PR #'+e.pull):''
    const text=n.file?blob?fileLinkPlain(n.file):fileLink(n.file):n.page?fileLinkPlain(n.page.url||n.page.file):''
    const link=n.page&&n.page.url?btn('Interface','interface',n.page.id,'mp-action'):''
    details.innerHTML='<div class="mp-proof">'+(e?title(when(e)+' · '+e.state)+para(e.summary):'')+text+
      flex(blob+pr+git+link+(n.page?btn('Source files','dive',n.key,'mp-action'):'')+
      (n.goals.length===1?btn('Start program','new',n.goals[0],'mp-action'):''))+'</div>'
  }
  function renderTicks(){
    const ids=visible.ids
    const single=new Set(visible.sources.map(n=>n.area.id)).size===1
    const scope=routeBy(focus)?.name||(single?inspect?.label:'')||''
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
    const msg=book?(ids.has(at)?marker():displayDate(at)+' · No matching change'):dateText()
    scrub.setAttribute('aria-valuetext',msg)
    const bar=root.querySelector('.mp-timebar')
    bar.dataset.label=msg
    const count=book&&indexes.length!==events.length?indexes.length+' of '+events.length+' changes':stat(indexes.length,'change')
    const range=book?displayDate(0)+' – '+displayDate(events.length-1):''
    $('mp-scope').textContent=(scope?scope+' · ':'')+(book?count+' · '+range:count+' in window')
    bar.title=book?'Green dots mark changes in view. Gray dots are other revisions.':'Changes in the current view'
    $('mp-key').innerHTML=(current.length?'<span class="changed">'+(book?lookback?'Changed · '+lookback+'d':'Changed here':'Changed')+'</span>':'')+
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
        bar.dataset.label=displayDate(i)+' · '+(visible.ids.has(i)?events[i].title:'No matching change')
      }
      scrub.onpointerdown=scrub.onpointerleave=()=>{
        delete bar.dataset.hover
        bar.dataset.label=scrub.getAttribute('aria-valuetext')
      }
    }
    if(typeof ResizeObserver==='function'){
      observer=new ResizeObserver(()=>{
        if(!container.clientWidth||bounds?.W===container.clientWidth&&bounds?.H===container.clientHeight)return
        if(!inspect)cam=null
        buildSpace(true)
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
      stopCamera();guide=null;shifted=false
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
      if(!container.hasPointerCapture(e.pointerId)){
        try{container.setPointerCapture(e.pointerId)}
        catch(error){if(error.name!=='NotFoundError')throw error}
      }
      container.classList.add('mp-dragging')
      zoomPoint(from.x,from.y,to.d/from.d,0,to.x-from.x,to.y-from.y)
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
      const hit=model.byKey.get(e.target.closest('[data-do="dive"]')?.dataset.key)
      const rate=e.deltaMode?.07:e.ctrlKey?.009:.003
      zoomPoint(x,y,Math.exp(clamp(-e.deltaY*rate,-.4,.4)),118,0,0,hit)
    },{passive:false})
    container.addEventListener('keydown',e=>{
      if(['+','=','-','0'].includes(e.key))zoomStep(e.key==='0'?'fit':e.key==='-'?'out':'in')
      else if(e.key.startsWith('Arrow')){
        guide=null
        cam.x+=e.key==='ArrowRight'?-50:e.key==='ArrowLeft'?50:0
        cam.y+=e.key==='ArrowDown'?-50:e.key==='ArrowUp'?50:0
        applyCamera()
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
      flex(btn('Sources','inventory')+btn('Design system','ui')+btn('Map with an agent','mapping'))+
      title('Reading the map')+sub('Scroll, pinch or select a node to reveal workflows, screens, revisions and files. Zoom back out or press 0 to fit the product.')+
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
  function searchMap(){
    const evidence=model.nodes.filter(n=>n.kind==='change'||n.file)
    show('Find on map','<label class="ov-field">Areas, workflows, journeys, files and revisions<input type="search" id="mp-search" placeholder="Search by name"></label>'+
      '<div id="mp-results">'+many(portfolio,a=>btn(a.name,'productArea',a.id,'ov-entry'))+many(account.routes,j=>btn(j.name,'journey',j.id,'ov-entry'))+
      many(areas,d=>btn(d.topic?d.topic+' · '+d.name:d.name,'area',d.id,'ov-entry'))+many(activated(),programRow)+
      many(evidence,n=>btn((n.file||changeLabel(n.change)+' · '+n.label)+' · '+n.parent.label,'locate',n.key,'ov-entry'))+'</div>')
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
    if(action==='linked')indexPanel(model.byKey.get(k))
    if(action==='index'||action==='allRoutes')indexPanel()
    if(action==='interface'){
      const page=p.overview.surfaces.find(s=>s.id===k)
      if(page)show(page.name,screen(page))
    }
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
