// The product canvas owns a camera. Inspection and task editing use the same
// plan, evidence and dialogs as Code and Custom.
  let book,at,account,focus='',span=7,daysBack=0
  let selection=null,areaId='',portfolio=[]
  const views=new Map()
  function resetTools(){
    selection=null
  }
  const routeBy=id=>account.routes.find(j=>j.id===id)
  const identity=()=>({x:0,y:0,z:1})
  let cam=identity(),bounds,space='',mapData,container,cameraLayer,observer
  const pointers=new Map()
  const symbols={
    people:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M16 4a4 4 0 0 1 0 7.5 M17 15a5 5 0 0 1 5 5v1',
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
  function refreshGraph(){
    const after=span===0?read(localKey()+'.read',0):0
    const groups=M.productAreas(p,w,areas)
    const active=groups.find(g=>g.id===areaId)
    if(!active)areaId=''
    account=returnModel(p,w,areas,{focus,days:span||7,after,daysBack,productArea:active})
    portfolio=areaGraph(groups,areas,account)
    if(focus&&!account.selected)focus=''
    const a=activeArea()
    if(focus)mapData=productGraph(account,areas,p.name)
    else if(a){
      const section={...a,section:true,stages:a.children}
      mapData=productGraph({...account,routes:[section],rows:account.rows.map(x=>({...x,journey:null}))},areas,p.name)
    }else mapData=null
  }
  const activeArea=()=>portfolio.find(a=>a.id===areaId)
  const areaBy=k=>portfolio.find(a=>a.id===k)
  function toolbar(brand){
    const modes='<div class="mp-mode">'+many(['product','code','custom'],k=>btn(k[0].toUpperCase()+k.slice(1),'lens',k,'','aria-pressed="'+(k===lens)+'"'))+'</div>'
    const actionBar=(book?tool('people','customers','Customers','',true):'')+tool('layers','allRoutes','Journeys','',true)+tool('box','programs','Programs','',true)+
      tool('time',p.timeline?'detail':'history',p.timeline?'Paths & history':'Changes')+tool('search','find','Search map')+
      tool('menu','menu','Workspace')
    return '<div class="ov-bar mp-global'+(book?' has-book':'')+'"><div class="mp-brand">'+brand+'</div>'+modes+
      tool('down','views',lens[0].toUpperCase()+lens.slice(1),'',true,'mp-switch')+
      '<div class="mp-actions">'+actionBar+'</div><span role="status" id="ov-status"></span></div>'
  }
  function dateText(){
    const r=account
    return r.date(r.through)+(r.live&&!r.source.asOf&&!daysBack?' · Now':'')
  }
  function timelineBar(){
    if(book)return editionBar()
    const r=account
    const start=span?r.date(r.start):'Since review'
    const cal=tool('time','period','Change window')
    const prefix=r.demo?'<small>Example</small>':''
    const handle='<input type="range" id="mp-scrub" min="1" max="'+(span||1)+'" value="'+(span-daysBack||1)+'" aria-label="Show changes through" aria-valuetext="'+dateText()+'" '+(span?'':'disabled')+'>'
    const latest=daysBack?returnModel(p,w,areas,{days:span,focus,productArea:activeArea()}):r
    const events=new Set(latest.collections[0].map(x=>r.date(x.time)))
    const ticks=Array.from({length:span},(_,i)=>{
      const date=new Date(r.end)
      if(r.source.asOf)date.setTime(r.end-(span-1-i)*86400000)
      else date.setDate(date.getDate()-span+1+i)
      return '<i class="'+(events.has(r.date(date))?'has-change':'')+'"></i>'
    }).join('')
    return '<div class="mp-timebar">'+cal+prefix+'<button data-do="period" class="mp-start">'+start+'</button>'+
      '<div class="mp-track"><div class="mp-ticks" aria-hidden="true">'+ticks+'</div>'+handle+'</div>'+
      '<button id="mp-day" class="'+(daysBack?'historical':'')+'" data-do="latest" title="Return to latest">'+dateText()+'</button></div>'
  }
  function landing(mast){
    const key=JSON.stringify([current,areaId,focus])
    if(key!==space){space=key;cam=views.get(key)||identity()}
    const edge=tool('minus','out','Zoom out')+tool('fit','fit','Fit map')+tool('plus','in','Zoom in')
    const a=activeArea()
    const back=focus?tool('back','unfocus',a?.name||'Product','',true):areaId?tool('back','rootMap','All areas','',true):''
    const inspect=focus?tool('layers','journeyInfo','Journey details',focus,true):
      a?a.journeys.length?tool('layers','index',stat(a.journeys.length,'journey'),'',true):tool('layers','areaInfo','Workflows',a.id,true):''
    const top=selection?tool('back','resetTools','Cancel','',true)+'<span id="mp-selected" role="status"></span>'+tool('done','finishScope','Continue','',true):back+inspect
    return '<div class="mp-frame'+(book?' with-book':'')+'">'+mast+(error?issue(error):'')+
      '<div class="mp-map">'+(top?'<div class="mp-top">'+top+'</div>':'')+
      '<div id="mp-viewport" tabindex="0" aria-label="Spatial product map. Drag to pan, pinch or use plus and minus to zoom. Press zero to fit.">'+
      '<div id="mp-world"></div></div>'+
      '<div class="mp-bottom">'+timelineBar()+'<div class="mp-dock mp-zoom">'+edge+'</div></div></div></div>'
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
    const more=x.extra?' <b>+'+x.extra+(book&&x.experiment?' tests':book?' more':'')+'</b>':''
    const active=state===1&&!book&&account.tasks.some(t=>t.text===x.text&&t.state===x.state)
    return '<button data-do="story" data-key="'+state+'" class="mp-note sig'+state+(attached?'':' general')+(active?' active':'')+'">'+
      '<span class="mp-kicker"><i>'+icon(attached?glyph:'time')+'</i>'+html(x.label)+more+'</span>'+
      '<span class="mp-note-text">'+html(x.text)+'</span>'+(x.detail?'<span class="mp-detail">'+html(x.detail)+'</span>':'')+'</button>'
  }
  function renderPortfolio(W,H){
    const n=portfolio.length,compact=W<780||H<470
    const {width,height,mid,points}=book&&n===7?editionLayout(W,H):areaLayout(n,W,H)
    bounds={W,H,width,height}
    const paths=[],buttons=[]
    const dot=(pt,r,cls)=>'<circle class="'+cls+'" cx="'+pt.x+'" cy="'+pt.y+'" r="'+r+'"/>'
    const wire=(a,b,arc,cls)=>'<path d="'+trace(a,b,arc)+'" class="'+cls+'"/>'
    const badges=a=>{
      const review=account.attention.some(x=>x.goals.some(id=>a.goals.includes(id)))
      const labels=['Changed',book?'Lab tested':'Active',review?'Review':book?'Question':'Check']
      return '<span class="pa-marks">'+many(a.states,(show,i)=>show?'<span class="pa-sign sig'+i+'">'+
        icon(['done','play','review'][i])+labels[i]+'</span>':'')+'</span>'
    }
    const mark='<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="m12 1 11 21-11-6-11 6zm0 6L7 16l5-3 5 3z"/></svg>'
    buttons.push('<button class="pa-root" data-do="portfolio" style="'+xy(mid.x,mid.y)+'"><i>'+mark+'</i><b>'+html(p.name)+'</b></button>')
    if(!n)buttons.push('<button class="border pa-empty" data-do="mapping" style="'+xy(mid.x,mid.y+105)+'">Map product areas</button>')
    for(const [i,a] of portfolio.entries()){
      const pt=points[i],side=pt.side,low=n===3&&i===2
      const tone=' hue'+i%4
      const dy=pt.y-mid.y
      const bend=(low?-.14:(dy<0?1:-1)*side*.12)
      paths.push(wire(mid,pt,bend,'pa-main'+tone))
      for(let j=0;j<i;j++){
        const b=portfolio[j]
        if(w.programs.some(x=>!x.closed&&x.scope.some(k=>a.goals.includes(k))&&x.scope.some(k=>b.goals.includes(k))))
          paths.push(wire(pt,points[j],.14,'pa-program'))
      }
      const main='<span class="pa-ring"><i></i>'+badges(a)+'</span>'
      buttons.push('<button type="button" class="pa-node'+tone+'" data-do="productArea" data-key="'+html(a.id)+'" style="'+xy(pt.x,pt.y)+'">'+main+'<b>'+html(a.name)+'</b></button>')
      // A small unlabeled satellite stands for a screen. A named branch
      // represents a workflow. The same workflow never gets two branches.
      const leaves=a.children.slice(0,6)
      const spread=book&&n===7&&W>=1140&&H>=575
      const showTopics=!a.fallback&&(spread||!compact&&n<=6&&leaves.length<=4&&H>=510)
      const radius=spread?Math.min(W*.11,182):compact?Math.min(W*.143,68):Math.min(width*.126,210)
      for(const [j,d] of leaves.entries()){
        const t=leaves.length===1?.5:j/(leaves.length-1)
        const angle=(t-.5)*(leaves.length===2?1.28:leaves.length===1?0:2.0)
        const fan=low?Math.PI*(leaves.length===1?.065:.5+(t-.5)*.86):(side===1?angle:Math.PI-angle)
        const h=compact?Math.min(height*.104,70):Math.min(height/(n>4?8.8:6.5),140)
        // Keep the space directly below a bottom area free for its name.
        // Alternate the third and fourth workflows onto a second row.
        const extra=low&&leaves.length>2
        const x=pt.x+(spread?side*radius*(1-.31*Math.abs(t-.5)):extra?(j%2?1:-1)*radius*(j<2?1.45:.91):Math.cos(fan)*radius*(low?1.26:1))
        const y=pt.y+(spread?(t-.5)*Math.min(152,H*.212,leaves.length*43):extra?(j<2?-.22:1.04)*h:Math.sin(fan)*h*(low?.48:1))
        const end={x,y}
        paths.push(wire(pt,end,(t-.5)*.27,'pa-stem'+tone))
        const count=Math.min(7,d.screens)
        const direction=spread?(side===1?Math.PI:0):extra?(j%2?0:Math.PI):low?Math.PI/2:side===1?0:Math.PI
        for(let q=0;q<count;q++){
          const theta=direction+(q-(count-1)/2)*.37
          const len=spread?15+q%3*5:compact?12+(q%3)*3:22+(q%3)*7
          const v={x:x+Math.cos(theta)*len,y:y+Math.sin(theta)*len}
          paths.push(wire(end,v,0,'pa-twig'+tone)+dot(v,compact?2.2:3.1,'pa-bud'+tone))
        }
        if(showTopics){
          const above=low||Math.sin(fan)<-.09
          buttons.push('<button type="button" class="pa-leaf '+(spread?(side===1?'east':'west'):(above?'north':'south'))+tone+'" data-do="area" data-key="'+html(d.goal)+'" style="'+xy(x,y)+'">'+
            '<i></i><span>'+html(d.label)+'</span></button>')
        }else paths.push(dot(end,compact?4:5,'pa-tip'+tone))
      }
    }
    cameraLayer.className='pa-map '+(compact?'compact':'roomy')
    cameraLayer.style.width=width+'px'
    cameraLayer.style.height=height+'px'
    cameraLayer.innerHTML='<svg class="mp-wires" aria-hidden="true">'+paths.join('')+'</svg>'+buttons.join('')
    maskLabels('.pa-root b,.pa-node b,.pa-leaf span,.pa-sign',width,height)
    if(selection)syncScope()
    if(book&&!views.has(space)&&height>H)zoomStep('fit')
    else applyCamera()
  }
  function maskLabels(selector,width,height){
    const svg=cameraLayer.querySelector('.mp-wires')
    const worldRect=cameraLayer.getBoundingClientRect()
    const scale=worldRect.width/width
    const cover=rect=>'<rect x="'+((rect.left-worldRect.left)/scale-3)+'" y="'+((rect.top-worldRect.top)/scale-2)+'" width="'+(rect.width/scale+6)+'" height="'+(rect.height/scale+4)+'" rx="4" fill="black"/>'
    const covers=many([...cameraLayer.querySelectorAll(selector)],el=>{
      if(el.matches('.mp-core span,.pa-root b,.pa-node b')){
        const range=document.createRange()
        range.selectNodeContents(el)
        return many([...range.getClientRects()],cover)
      }
      return cover(el.getBoundingClientRect())
    })
    svg.innerHTML='<defs><mask id="mp-clear" maskUnits="userSpaceOnUse" x="-5" y="-5" width="'+(width+10)+'" height="'+(height+10)+'"><rect width="'+width+'" height="'+height+'" fill="white"/>'+covers+'</mask></defs><g mask="url(#mp-clear)">'+svg.innerHTML+'</g>'
  }
  function renderSpace(){
    if(!container?.isConnected||!container.clientWidth||!container.clientHeight)return
    const W=container.clientWidth,H=container.clientHeight
    if(!mapData)return renderPortfolio(W,H)
    const {groups,signals,connections}=mapData
    const phone=W<860,short=phone&&H<610,multi=groups.length>1
    const tight=!phone&&W<1080
    const N=Math.min(2,groups.length)
    const longest=Math.max(...groups.map(j=>j.stages.length))
    const minW=book?Math.max(312,W):phone?Math.max(318,longest*74):Math.max(860,longest*206)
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
    const clusterMin=book&&short?144:short?117:phone?148:multi?261:385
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
      const tone=j.section?portfolio.findIndex(a=>a.id===j.id)%4:g%4
      const rx=phone?Math.min(width*(book&&longest>=4?.38:.355),250):width*(book&&!tight?.192:.17)
      const ry=phone?Math.min(h*(short?.30:.36),142):h*(multi?.38:.43)
      const points=orbit(j.stages.length,{x:mid,y:cy},{x:rx,y:ry},invert)
      for(const [i,pt] of points.entries()){
        const u=i/(points.length-1||1)
        pt.x=mid+(pt.x-mid)*.4+(u-.5)*rx*1.2
        if(points.length===1)pt.x=mid
        if(!phone){
          pt.y-=turn*(1-u)*ry*.24
          pt.x+=Math.sin(i*2.5+g)*Math.min(18,rx*.09)
          if(book&&points.length===5&&(i===1||i===4))pt.y+=ry*(i===1?.29:.26)
        }
      }
      const labelWidth=phone?Math.min(width*.81,368):Math.min(352,width*.288)
      all.push({points,center,g})
      back.push('<div class="mp-island hue'+tone+'" style="'+xy(center.x,cy+(invert?1:-1)*ry*.4)+'width:'+rx*3.1+'px;height:'+Math.min(460,h*1.4)+'px"></div>')
      nodes.push('<button class="mp-core hue'+tone+(invert?' invert':'')+'" data-do="'+(j.section?'areaInfo':'journeyInfo')+'" data-key="'+html(key)+'" style="'+xy(center.x,cy)+'width:'+labelWidth+'px"><i class="mp-seed">'+icon(j.section?'layers':'arrow')+'</i><span>'+html(j.name)+'</span>'+'</button>')
      points.forEach((pt,i)=>{
        const s=j.stages[i],toneClass=s.signals.length?tint(s.signals[0]):' hue'+tone
        const side=pt.x<center.x?-1:1
        const pos=invert?'below':'above'
        const labelW=phone?Math.min(105,width/Math.max(3,points.length)-(book?0:6)):Math.min(136,width*.105)
        const rings=!phone?many(Array.from({length:Math.min(5,s.screens)}),(_,q)=>{
          const t=(q-(Math.min(5,s.screens)-1)/2)*.44+(invert?-1:1)*(side<0?1.09:2.05)
          const a={x:pt.x+32*Math.cos(t),y:pt.y+32*Math.sin(t)}
          return line(trace(pt,a),'mp-twig')+'<circle cx="'+a.x+'" cy="'+a.y+'" r="2.8" class="mp-bud"/>'
        }):''
        paths.push(line(trace(center,pt,.13*side),'mp-branch hue'+tone)+rings)
        if(i&&!j.section){
          const bend=invert?.13:-.13
          paths.push(line(trace(points[i-1],pt,bend),'mp-sequence hue'+tone)+marker(points[i-1],pt,bend))
        }
        nodes.push('<button class="mp-stage '+pos+toneClass+'" data-do="area" data-key="'+html(s.goal)+'" style="'+xy(pt.x,pt.y)+'--label:'+labelW+'px">'+
          '<i class="mp-orb">'+(j.section?'':i+1)+many(s.signals.slice(1),v=>'<b class="sig'+v+'"></b>')+'</i>'+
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
      const inset=width*(book&&tight?.022:.038)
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
        const neutral=phone&&!x.targets.length
        const lane=neutral?b.y+39:b.y
        const d=phone?'M'+a.x+' '+a.y+' Q'+mx+' '+a.y+' '+mx+' '+(a.y+elbow)+' L'+mx+' '+(lane-elbow)+' Q'+mx+' '+lane+' '+(mx+(b.x-mx)*.33)+' '+lane+
          (neutral?' Q'+(b.x+(mx-b.x)*.23)+' '+lane+' '+b.x+' '+b.y:' L'+b.x+' '+b.y):
          'M'+a.x+' '+a.y+' C'+mx+' '+a.y+' '+mx+' '+b.y+' '+b.x+' '+b.y
        edges.push(line(d,'mp-lead '+(x.targets.length?'sig'+x.id:'neutral')))
      }
    }
    cameraLayer.style.width=width+'px'
    cameraLayer.style.height=height+'px'
    cameraLayer.insertAdjacentHTML('afterbegin',back.join('')+'<svg class="mp-wires" aria-hidden="true">'+paths.join('')+edges.join('')+'</svg>'+nodes.join(''))
    maskLabels('.mp-stage span,.mp-core span,.mp-note-text,.mp-detail,.mp-kicker',width,height)
    if(selection)syncScope()
    if(book&&!views.has(space)&&height>H)zoomStep('fit')
    else applyCamera()
  }
  function syncScope(){
    for(const id of selection)if(!region(id))selection.delete(id)
    for(const b of cameraLayer.querySelectorAll('.mp-stage,.pa-node,.pa-leaf,.mp-core[data-do=areaInfo]')){
      const k=b.dataset.key
      const ids=b.dataset.do==='area'?[k]:areaBy(k).goals
      const on=ids.filter(id=>selection.has(id)).length
      b.setAttribute('aria-pressed',on===ids.length?'true':on?'mixed':'false')
    }
    $('mp-selected').textContent=selection.size?stat(selection.size,'workflow'):'Pick areas or workflows'
    for(const b of root.querySelectorAll('[data-do="finishScope"]'))b.disabled=!selection.size
  }
  function toggleScope(action,k){
    if(sheet.open||!selection||!['productArea','area','areaInfo'].includes(action))return false
    const ids=action==='area'?[k]:areaBy(k).goals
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
    views.set(space,{...cam})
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
    if(book)syncEdition()
    const scrub=$('mp-scrub')
    if(scrub)scrub.oninput=()=>{
      if(book)return moveEdition(scrub.valueAsNumber,true)
      daysBack=span-scrub.valueAsNumber
      refreshGraph()
      $('mp-day').textContent=dateText()
      $('mp-day').classList.toggle('historical',daysBack>0)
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
  function portfolioPanel(){
    const global=focus||areaId?returnModel(p,w,areas,{days:span||7,daysBack,after:span===0?read(localKey()+'.read',0):0}):account
    show('Product areas',sub(p.reading?.purpose||p.purpose||p.name)+
      many(portfolio,a=>flex(btn(a.name,'productArea',a.id,'ov-entry')+btn('Edit','organize',a.id),'pa-line'))+
      flex(btn('New area','organize','','border')+btn('All workflows','all')+btn('Map with an agent','mapping'))+
      title('Across the product')+many(global.rows,(x,i)=>btn(x.label+' · '+x.text,'globalStory',String(i),'ov-entry'))+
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
  function openProductArea(a){
    if(!a)return
    const programs=activated().filter(x=>x.scope.some(k=>a.goals.includes(k)))
    show(a.name,flex(btn('Start program','areaProgram',a.id,'primary')+btn('Edit area','organize',a.id,'border'))+
      (book?contextButtons(a.goals):'')+title('Workflows')+many(a.goals,k=>btn(name(k),'area',k,'ov-entry'))+
      (a.journeys.length?title('Journeys through '+a.name)+many(a.journeys,j=>btn(j.name,'journey',j.id,'ov-entry')):'')+
      (programs.length?title('Programs')+many(programs,programRow):'')+
      flex(btn('All areas','rootMap')+btn('Select on map','selectScope')+btn('Design system','ui')))
  }
  function controls(){
    const r=account
    const inspect=p.journeys.length||p.timeline?btn(p.timeline?'Paths & history →':'Inspect paths →','detail'):''
    show('Workspace',flex(btn('New program','beginProgram','','primary')+btn('Programs','programs')+btn('Plan & settings','settings','','border'))+
      title('Explore')+flex(btn('Product areas','portfolio')+btn('New area','organize')+btn('All workflows','all')+btn('Journeys','index'))+
      flex(btn('Sources','inventory')+btn('Design system','ui')+inspect)+
      (book?title('History')+flex(btn('Git checkpoints','history')+btn('Simulated customers','customers')+btn('Experiments','experiments')):title('Time')+flex(btn('Change window','period')+btn('Changes','history')+btn('Activity','activity')))+
      title('Reading the map')+sub('Each area contains workflows. Open an area to see its updates, then explore its journeys. Small dots represent screens. Pick the product in the center to organize areas.')+
      sub(book?'Scrub between exact revisions. Changed marks a code change. Lab tested marks a separate sandbox experiment. Question is a suggested check.':'A green check marks a change, a blue triangle marks tracked work and an amber dot marks a check or decision. Drag the timeline to see earlier changes. Work and decisions stay current.')+
      sub((r.partial?'History is partial. ':'')+(r.source.scope||'The local map shows tracked tasks and source changes. Check production independently.'))+
      (p.example?flex(btn('Completed example →','example')+'<a href="https://github.com/nicholasswanson/aviator-oss" target="_blank" rel="noreferrer">Get the source ↗</a>'):''))
  }
  function beginProgram(){
    if(focus)return newProgram(routeBy(focus)?.goals||[])
    if(areaId)return newProgram(activeArea().goals)
    if(!portfolio.length)return newProgram()
    show('New program',title('Start in a product area')+many(portfolio,a=>btn(a.name,'areaProgram',a.id,'ov-entry'))+
      flex(btn('Select on map','selectScope','','border')+btn('Choose workflows','new')+btn('Journeys','index')))
  }
  function indexPanel(all=false){
    const r=account
    const a=all?null:activeArea(),routes=a?a.journeys:r.routes
    show(a?'Journeys through '+a.name:'Journeys',sub(a?'Choose a journey to follow it across the product.':p.reading?.purpose||p.purpose||p.name)+
      many(routes,j=>box(btn(j.name,'journey',j.id,'ov-entry')+sub(j.outcome)+flex(btn('Start program','start',j.id,'border')+btn('Edit journey','route',j.id))))+
      (a&&r.routes.length>routes.length?btn('All journeys','allRoutes','','border'):'')+
      flex(btn('＋ Journey','route','','border')+btn('＋ Goal','goal')+btn('All workflows','all')+btn('Map with an agent','mapping'))+
      sub((r.routes.some(j=>!j.owned)?'Proposed from source. ':'')+(areas.some(x=>x.stale)?'Source changed. Check affected workflows. ':''))+
      (p.journeys.length||p.timeline?btn(p.timeline?'Paths & history →':'Inspect paths →','detail'):''))
  }
  function searchMap(){
    show('Find on map','<label class="ov-field">Product areas, workflows and journeys<input type="search" id="mp-search" placeholder="Search by name"></label>'+
      '<div id="mp-results">'+many(portfolio,a=>btn(a.name,'productArea',a.id,'ov-entry'))+many(account.routes,j=>btn(j.name,'journey',j.id,'ov-entry'))+
      many(areas,d=>btn(d.topic?d.topic+' · '+d.name:d.name,'area',d.id,'ov-entry'))+many(activated(),programRow)+'</div>')
    const input=$('mp-search')
    input.oninput=()=>{
      for(const el of $('mp-results').children)el.hidden=!el.textContent.toLowerCase().includes(input.value.toLowerCase().trim())
    }
    input.focus()
  }
  function showJourney(j){
    const affected=w.programs.filter(a=>!a.closed&&a.scope.some(g=>j.goals.includes(g)))
    show(j.name,sub(j.outcome)+flex(btn('Start program','start',j.id,'primary')+btn('Edit journey','route',j.id))+
      (book?contextButtons(j.goals):'')+title('Workflows')+many(j.stages,(s,i)=>btn((i+1)+' · '+s.label,'area',s.goal,'ov-entry'))+
      (affected.length?title('Programs')+many(affected,programRow):'')+flex(btn('All journeys','allRoutes')+btn('Interface code','ui')))
  }
  function mapAction(action,k){
    if(['in','out','fit'].includes(action))zoomStep(action)
    if(action==='journeyInfo')showJourney(routeBy(k))
    if(action==='menu')controls()
    if(action==='find')searchMap()
    if(action==='views')show('View',flex(many(['Product','Code','Custom'],v=>btn(v,'lens',v.toLowerCase(),lens===v.toLowerCase()?'primary':'border'))))
    if(action==='index')indexPanel()
    if(action==='allRoutes')indexPanel(true)
    if(action==='programs')show('Programs',flex(btn('＋ New program','new','','primary')+btn('Select on map','selectScope','','border')+btn('Activity','activity'))+
      (book?savedEditions():'')+
      (activated().length?many(activated(),programRow):sub('Start from a journey or select several workflows to brief an agent.'))+
      (book?experimentList():'')+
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
      (daysBack?btn('Return to latest','latest','','border'):'')+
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
    if(book&&i===1&&!account.collections[1].length)return customerPanel(focus?routeBy(focus)?.goals:activeArea()?.goals)
    const r=account,xs=r.collections[i]
    const copy=r.rows[i]
    show(['What changed',book?'Programs and tests':'Work in progress','Your attention'][i],title(book?'Checkpoint · '+displayDate(at):i?'As of '+r.date(r.end):r.range)+
      (!xs.length?para(copy.text)+(copy.detail?sub(copy.detail):''):'')+
      many(xs,x=>{
        const affected=r.routes.filter(v=>r.highlights(v,[x]).length)
        const route=affected[0]
        return box(title(x.state+(x.time?' · '+r.date(x.time):''))+'<h2>'+html(x.text)+'</h2>'+(x.detail?para(x.detail):'')+
          many(affected,v=>sub(v.name))+
          (x.outdated?issue('Source has changed since this reading. Check the current product.'): '')+
          (x.experiment?btn('Inspect experiment','experiment',x.experiment,'primary'):x.task?btn(i===2?'Review task →':'Open task →','task',x.task,'primary'):x.program?btn('Open program','program',x.program,'primary'):
            x.shared?btn('Start program','new',x.goal,'primary'):btn('Start program','start',route?.id,'primary'))+chips(x.goals)+
          (x.file?fileLink(x.file)+sub('A proposed question based on linked evidence. Check it in the actual product.'): '')+
          (book&&x.records?flex(btn('Compare checkpoints','editionInfo','','border')+sourceCommit()):'')+many(x.records||[],v=>fileLinkPlain((v.deployment?'Production · '+v.deployment+' · ':'')+v.head)+many(v.files,f=>fileLink(f))))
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
      areaId=''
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
    if(action==='latest'){daysBack=0;home();return}
    if(action==='portfolio')portfolioPanel()
    if(action==='productArea'||action==='rootMap'){
      focus=''
      areaId=action==='rootMap'?'':k
      lens='product'
      home()
      return
    }
    if(action==='areaInfo')openProductArea(areaBy(k))
    if(action==='organize')organize(areaBy(k))
    if(action==='areaProgram')newProgram(areaBy(k)?.goals||[])
    if(action==='beginProgram')beginProgram()
    if(['span','checkpoint','lens','detail'].includes(action))resetTools()
    mapAction(action,k)
    if(action==='journey'||action==='unfocus'){
      lens='product'
      if(k&&activeArea()&&!activeArea().journeys.some(j=>j.id===k))areaId=''
      focus=k
      home()
    }
    if(action==='choose'||action==='chooseJourney'){
      const start=action==='choose'
      show(start?'What should improve?':'All journeys',many(account.routes,r=>btn(r.name,start?'start':'journey',r.id,'ov-entry'))+(start?flex(btn('Select on map','selectScope','','border')+btn('All workflows','new')):''))
    }
    if(action==='start')newProgram(routeBy(k)?.goals||[])
    if(action==='globalStory'){areaId='';focus='';lens='product';home();story(Number(k))}
    if(action==='story')story(Number(k))
    if(action==='history')book?editionPanel():historyPanel()
    if(action==='period')periodPanel()
    if(action==='span'){span=Number(k);daysBack=0;home()}
    if(action==='checkpoint'){saveLocal(localKey()+'.read',account.end);span=0;daysBack=0;home()}
    if(action==='route')routeForm(routeBy(k))
  }
