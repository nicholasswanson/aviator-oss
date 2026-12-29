  // Discrete checkpoints use their own map and plan. A drag keeps the input
  // mounted so pointer capture and keyboard focus survive the redraw.
  const displayDate=i=>new Date(book.frames[i].time).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
  const dateKey=()=>book.frames[at].time.slice(0,10)
  const frameNow=()=>book.frames[at]
  const sourceCommit=()=>!book.repo?fileLinkPlain(short(p.head)):'<a class="border" target="_blank" rel="noopener noreferrer" href="https://github.com/'+html(book.repo)+'/commit/'+p.head+'">View commit ↗</a>'
  const marker=()=>displayDate(at)+' · '+frameNow().headline
  function editionBar(){
    const count=book.frames.length
    const ticks=many(book.frames,()=>'<i></i>')
    return '<div class="mp-timebar edition-bar">'+
      '<button aria-label="Previous checkpoint" data-do="prevEdition" class="ed-dir">'+icon('back')+'</button>'+
      '<div class="mp-track"><div class="mp-ticks" aria-hidden="true">'+ticks+'</div><input type="range" id="mp-scrub" min="0" max="'+(count-1)+'" value="'+at+'" aria-label="Product history" aria-valuetext="'+html(marker())+'"></div>'+
      '<button aria-label="Next checkpoint" data-do="nextEdition" class="ed-dir next">'+icon('back')+'</button>'+
      '<button id="mp-day" data-do="history" title="Timeline and product history">'+displayDate(at)+' '+icon('down')+'</button>'+
      '<button data-do="latest" id="ed-last">Latest</button></div>'
  }
  function syncEdition(){
    const scrub=$('mp-scrub')
    if(!scrub||!book)return
    scrub.value=at
    scrub.setAttribute('aria-valuetext',marker())
    $('mp-day').innerHTML=displayDate(at)+' '+icon('down')
    $('ed-last').disabled=at===book.frames.length-1
    root.querySelector('[data-do=prevEdition]').disabled=at===0
    root.querySelector('[data-do=nextEdition]').disabled=$('ed-last').disabled
  }
  function moveEdition(index){
    if(!Number.isInteger(index)||!book.frames[index])return
    const currentPage=surfaceNode(inspect)?.page
    if(book.explored&&currentPage&&selectedVariant(currentPage)){
      selections.set(variantKey(currentPage),selectedVariant(currentPage))
    }
    at=index
    resetTools()
    if(sheet.open)sheet.close()
    loadPlan()
    refreshGraph()
    buildSpace(true)
    if(/^https?:$/.test(location.protocol)){
      const address=new URL(location.href)
      address.searchParams.set('at',dateKey())
      address.searchParams.delete('view')
      address.searchParams.delete('journey')
      address.searchParams.delete('workflow')
      address.searchParams.delete('screen')
      const screen=absent?.node||surfaceNode(inspect)
      if(screen){
        address.searchParams.set('workflow',screen.goals[0])
        address.searchParams.set('screen',screen.page.url)
      }
      if(book.localHistory)address.searchParams.set('rev',frameNow().head)
      if(book.explored)address.searchParams.set('product',p.id)
      else address.searchParams.delete('product')
      address.searchParams.delete('area')
      history.replaceState(null,'',address)
    }
  }
  function editionPanel(all=false){
    if(visible.visual&&!all){
      const {ids,shots,labels,mode}=visible.visual
      const moments=shots.map((_,i)=>i).filter(i=>shots[i]&&(ids.has(i)||!shots[i-1]))
      show(visible.name+' · Screen history',
        sub('Green dots show a visual difference from the previous '+mode+' capture. The dates are Git checkpoints. Release dates are unknown.')+
        flex(btn('Inspect revision','editionInfo','','border')+btn('All revisions','allMoments')+btn('Recorded screens','recorded'))+
        title(stat(ids.size,'visual change'))+
        many(moments.reverse(),i=>btn(displayDate(i)+' · '+labels[i]+' · '+short(book.frames[i].head),'moment',i,'ov-entry')))
      return
    }
    const rows=events.filter(e=>all||visible.ids.has(e.index))
    show('Product history',title('Highlight changes on the map')+
      flex(many([[0,'Selected revision'],[30,'30 days'],[90,'90 days']],([days,label])=>btn(label,'lookback',days,lookback===days?'primary':'border')))+
      sub('Each dot is a selected Git revision. Green dots touch what is in view. Dates show commits. Release and actual usage are unverified.')+
      flex(btn('Inspect '+displayDate(at),'editionInfo','','border')+btn('Latest map','latest')+
        (rows.length<events.length?btn('All revisions','allMoments'):'')+(all?btn('In view','history'):''))+
      title((all?'All revisions':'In view')+' · '+rows.length+' of '+events.length)+
      many(rows.reverse(),e=>'<button class="ov-entry ed-moment" data-do="moment" data-key="'+e.index+'" aria-current="'+(e.index===at)+'"><span>'+when(e)+'</span><b>'+html(e.title)+'</b></button>'))
  }
  function editionInfo(){
    const f=frameNow(),d=p.delta,prev=at?editionAt(book,at-1,M):null
    const selected=(f.productAreas||book.productAreas).find(a=>a.goals.includes(f.goal))
    const comparison=prev?'<div class="ed-diff">'+many(['added','removed','edited'],k=>'<span><b>'+d[k].length+'</b>'+k+'</span>')+'</div>'+
      sub('Route files since '+displayDate(at-1)+'. Includes intervening commits. A move can count as both a removal and an addition.')+
      many(['added','removed','edited'],k=>!d[k].length?'':'<details><summary>'+stat(d[k].length,'route')+' '+k+'</summary>'+many(d[k],path=>'<div class="ov-path">'+html(path)+'</div>')+'</details>'):
      sub('First checkpoint · '+p.counts.routes+' route files.')
    const previous=prev?.overview.proposals.find(d=>d.id===f.goal)
    const now=p.overview.proposals.find(d=>d.id===f.goal)
    const before=prev&&now&&previous?.outcome!==now.outcome?box(title(displayDate(at-1))+
       para(previous?.outcome||'This workflow was absent from the earlier map.')+title(displayDate(at))+para(now.outcome)):''
    show(displayDate(at)+' · '+(at+1)+' of '+book.frames.length,
      title('In code · release unverified')+'<h2>'+html(f.headline)+'</h2>'+para(f.summary)+
      flex((selected?btn('Show '+selected.name,'productArea',selected.id,'primary'):'')+btn('All checkpoints','history','','border'))+
      (f.question?box(title('Worth checking')+para(f.question)+sub(f.reason)+btn('Start program','changeProgram','','primary')):'')+
      before+title('Evidence · '+short(p.head))+flex(sourceCommit()+(prev?btn('Previous map','prevEdition','','border'):''))+
      many(p.period.records[0].files,f=>fileLink(f))+
      title('Map comparison')+comparison+
      flex(btn('All checkpoints','history')))
  }
  function customerState(c){
    const types=new Set(c.events.map(e=>e.type)),has=key=>types.has(key)
    if(has('return'))return 'Reactivated'
    if(has('end'))return has('accrue')&&!has('settle')?'Ended · commission owed':'Subscription ended'
    if(has('schedule'))return 'Cancellation scheduled'
    if(c.events.at(-1).type==='fail')return 'Payment overdue'
    if(has('activate'))return 'Second product active'
    if(has('retry'))return 'Payment recovered'
    if(has('upgrade'))return has('join')?'Team upgraded':'Paid plan'
    if(has('trial'))return 'Trial started'
    if(has('click'))return 'Link activated'
    if(has('create'))return 'Awaiting first click'
    return has('setup')?'No link created':'Signed up'
  }
  function savedEditions(){
    const saved=book.frames.map((f,i)=>{
      const key='aviator.planning.1.'+current+'.'+f.head
      const n=(memory.get(key)||read(key,M.blank())).programs.length
      return i!==at&&n?btn(displayDate(i)+' · '+stat(n,'program'),'saved',i,'ov-entry'):''
    }).join('')
    return (saved?title('Saved at other checkpoints')+saved:'')+title('Your programs · '+displayDate(at))
  }
  const contextButtons=keys=>flex(keys.includes(frameNow().goal)?btn('View change','editionInfo'):'')
  function simulate(j){
    const people=p.customers.map(c=>({...c,matches:c.events.filter(e=>j.goals.includes(e.goal))}))
      .filter(c=>c.matches.length).sort((a,b)=>b.matches.length-a.matches.length)
    const url=c=>'./lifecycle/?'+new URLSearchParams({journey:j.id,name:j.name,workspace:c.id,at:dateKey(),back:dateKey()})
    show('Simulations',title(j.name)+sub('Choose a fictional workspace to replay its history through '+displayDate(at)+' or try another action. The map and the product stay unchanged.')+
      (people.length?many(people,c=>box(flex('<h3>'+html(c.name)+'</h3>'+sub(customerState(c)),'ov-between')+
        sub(c.matches.at(-1).label)+flex('<a class="border ed-link" href="'+html(url(c))+'">Run scenario ↗</a>'+btn('Trace steps','simulateSteps',j.id+':'+c.id)))):sub('No examples have reached this journey by this date.'))+
      btn('Back to journey','journey',j.id))
  }
  function playbackAction(action,k){
    const f=frameNow()
    switch(action){
      case 'period':case 'history':editionPanel();break
      case 'lookback':lookback=Number(k);sheet.close();buildSpace(true);break
      case 'allMoments':editionPanel(true);break
      case 'moment':moveEdition(+k);break
      case 'prevEdition':moveEdition(at-1);break
      case 'nextEdition':moveEdition(at+1);break
      case 'latest':moveEdition(book.frames.length-1);break
      case 'editionInfo':editionInfo();break
      case 'simulate':simulate(routeBy(k));break
      case 'simulateSteps':{
        const [jid,cid]=k.split(':')
        const j=routeBy(jid),c=p.customers.find(x=>x.id===cid)
        show(c.name,title('Simulation · '+j.name)+many(c.events.filter(e=>j.goals.includes(e.goal)),e=>btn(account.date(e.date)+' · '+e.label,'area',e.goal,'ov-entry'))+
          flex(btn('Other workspaces','simulate',jid)+btn('Start program','start',jid)))
        break
      }
      case 'changeProgram':newProgram(unique([f.goal,...f.also]),null,{name:f.headline,objective:f.question,criteria:'Check the behavior before and after '+short(p.head)+'. '+f.reason});break
      case 'saved':moveEdition(+k);mapAction('programs','');break
      default:return false
    }
    return true
  }
