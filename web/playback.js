  // Discrete checkpoints use their own map and plan. A drag keeps the input
  // mounted so pointer capture and keyboard focus survive the redraw.
  const displayDate=i=>new Date(book.frames[i].time).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
  const dateKey=()=>book.frames[at].time.slice(0,10)
  const frameNow=()=>book.frames[at]
  const sourceCommit=()=>'<a class="border" target="_blank" rel="noopener noreferrer" href="https://github.com/'+html(book.repo)+'/commit/'+p.head+'">View commit ↗</a>'
  const marker=()=>displayDate(at)+' · '+frameNow().headline
  function editionBar(){
    const count=book.frames.length
    const ticks=many(book.frames,(_,i)=>'<i class="'+(i<=at?'has-change':'')+'"></i>')
    return '<div class="mp-timebar edition-bar">'+tool('time','history','All checkpoints')+
      '<button aria-label="Previous checkpoint" data-do="prevEdition" class="ed-dir">'+icon('back')+'</button>'+
      '<div class="mp-track"><div class="mp-ticks" aria-hidden="true">'+ticks+'</div><input type="range" id="mp-scrub" min="0" max="'+(count-1)+'" value="'+at+'" aria-label="Product history" aria-valuetext="'+html(marker())+'"></div>'+
      '<button aria-label="Next checkpoint" data-do="nextEdition" class="ed-dir next">'+icon('back')+'</button>'+
      '<button id="mp-day" data-do="editionInfo" title="Inspect this checkpoint">'+displayDate(at)+' '+icon('down')+'</button>'+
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
    root.querySelectorAll('.mp-ticks i').forEach((el,i)=>el.classList.toggle('has-change',i<=at))
    const bar=root.querySelector('.edition-bar')
    bar.dataset.label=marker()
    bar.style.setProperty('--read',100*at/(book.frames.length-1)+'%')
  }
  function moveEdition(index,drag=false){
    if(!Number.isInteger(index)||!book.frames[index])return
    at=index
    if(/^https?:$/.test(location.protocol)){
      const address=new URL(location.href)
      address.searchParams.set('at',dateKey())
      address.searchParams.delete('view')
      address.searchParams.delete('area')
      history.replaceState(null,'',address)
    }
    resetTools()
    lens='product'
    if(drag){
      const wasFocused=!!focus
      loadPlan()
      refreshGraph()
      if(wasFocused&&!focus){
        // Rebuild the upper navigation after pointer capture is released.
        $('mp-scrub').onchange=()=>home()
      }
      const count=root.querySelector('[data-do=index] span')
      if(count&&activeArea())count.textContent=stat(activeArea().journeys.length,'journey')
      syncEdition()
      renderSpace()
    }else home()
  }
  function editionPanel(){
    show('Product history',sub(book.frames.length+' selected code revisions · '+displayDate(0)+' – '+displayDate(book.frames.length-1)+' '+dateKey().slice(0,4)+'. Dates identify commits. Release dates are unverified.')+
      flex(btn(at?'Compare with previous':'First checkpoint','editionInfo','','primary')+btn('Latest map','latest','','border'))+
      many(book.frames.map((f,i)=>({...f,i})).reverse(),f=>'<button class="ov-entry ed-moment" data-do="moment" data-key="'+f.i+'" aria-current="'+(f.i===at)+'"><span>'+displayDate(f.i)+'</span><b>'+html(f.headline)+'</b></button>'))
  }
  function editionInfo(){
    const f=frameNow(),d=p.delta,prev=at?editionAt(book,at-1,M):null
    const selected=book.productAreas.find(a=>a.goals.includes(f.goal))
    const comparison=prev?'<div class="ed-diff">'+many(['added','removed','edited'],k=>'<span><b>'+d[k].length+'</b>'+k+'</span>')+'</div>'+
      sub('Route files since '+displayDate(at-1)+'. Includes intervening commits. A move can count as both a removal and an addition.')+
      many(['added','removed','edited'],k=>!d[k].length?'':'<details><summary>'+stat(d[k].length,'route')+' '+k+'</summary>'+many(d[k],path=>'<div class="ov-path">'+html(path)+'</div>')+'</details>'):
      sub('First checkpoint · '+p.counts.routes+' route files.')
    const previous=prev?.overview.proposals.find(d=>d.id===f.goal)
    const now=p.overview.proposals.find(d=>d.id===f.goal)
    const before=prev&&previous?.outcome!==now.outcome?box(title(displayDate(at-1))+
       para(previous?.outcome||'This workflow was absent from the earlier map.')+title(displayDate(at))+para(now.outcome)):''
    show(displayDate(at)+' · '+(at+1)+' of '+book.frames.length,
      title('In code · release unverified')+'<h2>'+html(f.headline)+'</h2>'+para(f.summary)+
      flex(btn('Show '+selected.name,'productArea',selected.id,'primary')+btn('All checkpoints','history','','border'))+
      (f.question?box(title('Worth checking')+para(f.question)+sub(f.reason)+btn('Start program','changeProgram','','primary')):'')+
      (f.example?title('Simulation · fictional workspace')+flex(labLink(f.example.id,f.example.label)+(at&&p.customers.find(c=>c.id===f.example.id)?.events.some(e=>e.date<=book.frames[at-1].time.slice(0,10))?labLink(f.example.id,'Compare '+displayDate(at-1),'',book.frames[at-1].time.slice(0,10)):'')):'')+
      before+title('Evidence · '+short(p.head))+flex(sourceCommit()+(prev?btn('Previous map','prevEdition','','border'):''))+
      many(p.period.records[0].files,f=>fileLink(f))+
      title('Map comparison')+comparison+
      flex(btn('Simulated customers','customers')+btn('All checkpoints','history')))
  }
  const labLink=(id,label,experiment='',date=dateKey())=>'<a class="primary ed-link" href="./lifecycle/?workspace='+encodeURIComponent(id)+'&amp;at='+encodeURIComponent(date)+'&amp;back='+dateKey()+(experiment?'&amp;experiment='+encodeURIComponent(experiment):'')+'">'+html(label)+' ↗</a>'
  const contextButtons=keys=>flex(btn('Customer activity','relatedCustomers',keys.join(','),'border')+
      (p.experiments.some(x=>x.scope.some(k=>keys.includes(k)))?btn('Sandbox tests','relatedTests',keys.join(','),'border'):'')+
      (keys.some(k=>[frameNow().goal,...frameNow().also].includes(k))?btn('View change','editionInfo'):''))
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
  function customerPanel(keys){
    const customers=p.customers.filter(c=>!keys||c.events.some(e=>keys.includes(e.goal)))
    const count=type=>customers.filter(c=>c.events.some(e=>e.type===type)).length
    const rows=customers.map(c=>{
      const last=c.events.filter(e=>!keys||keys.includes(e.goal)).at(-1)
      return '<button class="ov-entry ed-company" data-do="customer" data-key="'+html(c.id)+'"><b>'+html(c.name)+'</b><span>'+html(customerState(c))+'</span><small>'+html(account.date(last.date)+' · '+last.label)+'</small></button>'
    })
    show('Customers',title('Simulation · '+displayDate(at))+
      sub((keys?'Showing activity linked to these workflows. ':'')+'Fictional workspace histories. Counts describe these examples only.')+
      (keys?chips(keys):'')+
      (rows.length?'<div class="ed-diff">'+many([['signup','Signups'],['click','Activated'],['activate','Expanded'],['end','Ended']],([t,label])=>'<span><b>'+count(t)+'</b>'+label+'</span>')+'</div>'+sub('Activation starts with the first tracked click. Expansion starts with a second product. Ended counts completed cancellations, including customers who returned.')+rows.join(''):sub('No matching events by this date.'))+
      flex((keys?btn('All customers','customers','','border'):'')+btn('Product history','history')))
  }
  function customerDetail(id){
    const c=p.customers.find(x=>x.id===id)
    if(!c)return customerPanel()
    const goals=unique(c.events.map(e=>e.goal))
    show(c.name,title('Simulation · '+displayDate(at))+'<h2>'+html(customerState(c))+'</h2>'+
      flex(labLink(c.id,'Try this workspace')+btn('Start program','customerProgram',c.id,'border'))+
      sub('Explore a different decision in a temporary copy. The recorded example stays intact.')+
      title('Activity through '+displayDate(at))+
      many(c.events,e=>'<button class="ov-entry ed-moment" data-do="area" data-key="'+html(e.goal)+'"><span>'+html(account.date(e.date))+'</span><b>'+html(e.label)+'</b></button>')+
      title('Areas visited')+flex(many(portfolio.filter(a=>a.goals.some(k=>goals.includes(k))),a=>btn(a.name,'productArea',a.id,'ov-chip')))+
      btn('All customers','customers','','border'))
  }
  function savedEditions(){
    const saved=book.frames.map((f,i)=>{
      const key='aviator.planning.1.'+current+'.'+f.head
      const n=(memory.get(key)||read(key,M.blank())).programs.length
      return i!==at&&n?btn(displayDate(i)+' · '+stat(n,'program'),'saved',i,'ov-entry'):''
    }).join('')
    return (saved?title('Saved at other checkpoints')+saved:'')+title('Your programs · '+displayDate(at))
  }
  function experimentList(keys){
    const tests=p.experiments.filter(x=>!keys||x.scope.some(k=>keys.includes(k)))
    if(!tests.length)return sub('Sandbox tests are available at the latest checkpoint.')+btn('Go to latest','latestTests','','border')
    return title('Agent experiments · simulation')+sub('Separate sandbox branches. Each preview changes a fictional product. No change has been applied to Dub.')+
      many(tests,x=>'<button class="ov-entry" data-do="experiment" data-key="'+html(x.id)+'"><b>'+html(x.name)+'</b><span>'+x.tests+' tests passed · '+(x.conflicts.length?'Conflicts with '+x.conflicts.length+' branches':'No merge conflicts found')+'</span></button>')
  }
  function experimentDetail(id){
    const x=p.experiments.find(t=>t.id===id)
    if(!x)return
    const peers=p.experiments.filter(t=>x.conflicts.includes(t.id))
    show(x.name,title('Sandbox branch · '+x.tests+' tests passed')+para(x.result)+
      flex(labLink(x.workspace,'Try experiment',x.id,x.date)+labLink(x.workspace,'Compare baseline','',x.date))+
      sub('Starts from '+p.customers.find(c=>c.id===x.workspace)?.name+' on '+account.date(x.date)+'. Temporary test data only.')+
      title('Review before combining')+para(x.check)+
      (peers.length?issue('These branches edit the same billing logic and conflict in Git. Each was tested separately.')+many(peers,t=>btn(t.name,'experiment',t.id,'ov-entry')):sub('No text conflicts across the other four branches. Combined behavior still needs a test.'))+
      title('Related workflows')+chips(x.scope)+flex(btn('Start follow-up','testProgram',id,'primary')+btn('All experiments','experiments','','border')))
  }
  function playbackAction(action,k){
    const f=frameNow()
    switch(action){
      case 'period':case 'history':editionPanel();break
      case 'moment':moveEdition(+k);editionInfo();break
      case 'prevEdition':moveEdition(at-1);break
      case 'nextEdition':moveEdition(at+1);break
      case 'latest':moveEdition(book.frames.length-1);break
      case 'editionInfo':editionInfo();break
      case 'customers':customerPanel();break
      case 'relatedCustomers':customerPanel(k.split(','));break
      case 'customer':customerDetail(k);break
      case 'customerProgram':{
        const c=p.customers.find(c=>c.id===k)
        newProgram(unique(c.events.map(e=>e.goal)),null,{name:'Review the '+c.name+' scenario',objective:'Reproduce the simulated path through '+displayDate(at)+' and improve the outcome for similar workspaces.',criteria:'Verify the affected steps against the actual product. Test data is illustrative.'});break
      }
      case 'changeProgram':newProgram(unique([f.goal,...f.also]),null,{name:f.headline,objective:f.question,criteria:'Check the behavior before and after '+short(p.head)+'. '+f.reason});break
      case 'saved':moveEdition(+k);mapAction('programs','');break
      case 'latestTests':moveEdition(book.frames.length-1);mapAction('programs','');break
      case 'relatedTests':show('Related experiments',experimentList(k.split(',')));break
      case 'experiments':show('Experiments',experimentList());break
      case 'experiment':experimentDetail(k);break
      case 'testProgram':{
        const x=p.experiments.find(t=>t.id===k)
        newProgram(x.scope,null,{name:x.name,objective:'Evaluate this sandbox proposal in the actual product. '+x.result,criteria:x.check});break
      }
      default:return false
    }
    return true
  }
  function editionLayout(W,H){
    const width=W,height=Math.max(452,H),mid={x:width*.5,y:height*.465}
    const small=width<780
    const pad=Math.max(small?60:90,height*.126),last=height-(small?89:98)
    const points=Array.from({length:7},(_,i)=>{
      const side=i%2?1:-1,row=Math.floor(i/2)
      const x=width/2+side*width*(small?[.233,.29,.28,.227]:[.194,.224,.223,.188])[row]
      const y=pad+(last-pad)*(row/(side<0?3:2))+(side>0&&row===1?height*.037:0)
      return {side,x,y}
    })
    return {width,height,mid,points}
  }
