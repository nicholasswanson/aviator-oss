import * as baseline from './model.mjs'

const el=id=>document.getElementById(id)
const picker=el('customer'), calendar=el('date'), lab=el('lab')
const query=new URLSearchParams(location.search)
const experiments={
  pause: {name:'Pause plan', workspace:'c', model:()=>import('./variants/pause/model.mjs')},
  payout:{name:'Payout review', workspace:'f', model:()=>import('./variants/payout/model.mjs')},
  trial: {name:'Trial renewal', workspace:'c', at:'2026-05-04', model:()=>import('./variants/trial/model.mjs')},
  invite:{name:'Team invite', workspace:'c', at:'2026-04-25', model:()=>import('./variants/invite/model.mjs')},
  notice:{name:'Payment reminder', workspace:'e'}
}
const requested=query.get('experiment')
const experiment=Object.hasOwn(experiments,requested)?experiments[requested]:null
let {next,options,replay}=baseline
let notice,noticeView='overview'
const d=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
const date=value=>d.format(new Date(value+'T00:00:00Z'))
const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
let customer,events,step=0,edits=[],timer=null
const icon=key=>{
  const shapes={
    next:'M9 5l7 7-7 7',prev:'M15 5l-7 7 7 7',reset:'M4 4v6h6 M4 10a8 8 0 1 1 .7 6',
    run:'M6 4v16l13-8z',pause:'M8 5v14M16 5v14',check:'m4 12 5 5L20 6',
    plus:'M5 12h14M12 5v14',arrow:'M4 12h16M13 5l7 7-7 7',down:'m6 9 6 6 6-6'
  }
  return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" aria-hidden="true"><path d="'+shapes[key]+'"/></svg>'
}

function story(s,at,available){
  const offers=type=>available.some(a=>a.type===type)
  if(!s.account)return ['No account yet','Create a test account and set up the first workspace.','signup']
  if(s.actor==='invitee')return ['Join '+safe(customer.name),'Accept the invitation to work with the existing team. The owner stays signed in separately.','join']
  if(s.teammateSession&&s.actor==='guest'&&s.member==='joined')return ['Teammate signed out','Return as the same teammate. Only the owner can change billing settings.','memberLogin']
  if(s.actor==='guest')return s.member==='invited'
    ? ['Teammate invited','Accept the invite to see which actions a teammate can take.','join']
    : ['Signed out','Sign in to continue with the same workspace.','login']
  if(!s.workspace)return ['Account created','The owner can now set up a workspace.','setup']
  if(s.actor==='member')return ['Teammate view',s.teammateSession?'You can now create links in this workspace. Billing stays with the owner.':'Publish links as a teammate. Sign out and return as owner to manage billing.','create']
  if(offers('openInvite'))return ['Invitation sent','Open the invitation in a separate teammate session while the owner remains signed in.','openInvite']
  if(offers('confirmPayout'))return ['Confirm $'+s.pending+' payout','This pays the full commission balance. Any other action clears this review.','confirmPayout']
  if(offers('reviewPayout'))return [s.plan==='ended'?'Subscription ended':'Partner payment due','The owner can review $'+s.pending+' in earned commissions, even after the program ends.','reviewPayout']
  if(edits.at(-1)?.type==='confirmPayout')return ['Partner balance settled','The reviewed balance was paid once. No commissions are outstanding.',s.plan==='ended'?'return':'accrue']
  if(offers('pause'))return ['Keep the plan or cancel','Pause billing for one month with automatic renewal, or schedule cancellation at period end.','pause','schedule']
  if(offers('resume'))return ['Subscription paused','Billing resumes on '+date(s.pauseUntil)+'. Resume early or schedule cancellation while paused.','resume','schedule']
  if(s.plan==='trial'&&s.trialEndsOn){
    if(s.scheduled)return ['Renewal declined','The workspace returns to free on '+date(s.trialEndsOn)+'. Advance to that date or change your decision.','end','undo']
    if(available.some(a=>a.type==='schedule'&&a.title.startsWith('Decline')))return ['Trial ends '+date(s.trialEndsOn),'Upgrade today or decline renewal. If you do nothing, the workspace returns to free.','upgrade','schedule']
    return ['Free trial in progress','The trial ends on '+date(s.trialEndsOn)+'. Upgrading now activates a paid plan.','upgrade']
  }
  if(s.plan==='free'&&s.trialEndsOn)return ['Back on the free plan','Your links and click history are still here. The trial has already been used.','upgrade']
  if(s.plan==='ended'&&s.pending)return ['Subscription ended','The program has stopped. The owner can still pay the outstanding $'+s.pending+' commission balance.','settle']
  if(s.plan==='ended'&&s.overdue)return ['Invoice still due','Settle the invoice to reactivate this subscription.','payDebt']
  if(s.plan==='ended')return ['Subscription ended','The owner can reactivate the plan. Past links and click counts stay in the workspace.','return']
  if(s.scheduled)return ['Cancellation scheduled','Access continues through this period. Advance to its end or reverse the request.','end']
  if(s.overdue){
    if(at<'2026-07-23')return ['Payment overdue','There is no way to retry this invoice in the current simulation.','create']
    return ['Payment overdue',at<'2026-10-06'?'Try the payment again. Cancellation is unavailable while this invoice is overdue.':'The owner can retry payment or schedule cancellation with a balance due.','retry']
  }
  if(s.member==='invited')return ['Invitation sent','Sign out to accept the invitation as a teammate.','logout']
  if(!s.links)return ['Waiting for a first link','The workspace exists. Activation requires a tracked link and its first click.','create']
  if(!s.clicks)return ['Link ready to share','Record the first visitor click to activate link analytics.','click']
  if(s.plan==='free')return ['Link analytics active','The first visitor clicked a link. Try a paid plan or bring a teammate into the workspace.',at>='2026-04-23'?'trial':'upgrade']
  if(s.plan==='trial')return ['Free trial in progress','Upgrade to enable a partner program or try inviting a teammate.','upgrade']
  if(!s.partners)return ['Paid plan active','Try expanding from tracked links to a partner program.','activate']
  if(!s.invited)return ['Program launched','Invite a first partner to start earning commissions.','invite']
  if(s.pending)return ['Partner payment due','Try paying the balance now or test what happens after cancellation.','settle']
  if(s.paid)return ['Partner balance settled','The program can keep earning commissions.','accrue']
  return ['Partner invited','Simulate a sale that earns the partner a commission.','accrue']
}

function stop(){ clearInterval(timer); timer=null }
function checkpoint(){return step===events.length?calendar.value:events[Math.max(0,step-1)].date}
function snapshot(){return edits.reduce(next,replay(events.slice(0,step),checkpoint()))}
function reset(){
  stop()
  events=customer.events.filter(e=>e.date<=calendar.value)
  step=events.length
  edits=[]
  render()
}
function announce(msg){el('message').textContent=msg}
function drawControl(key,label,disabled=false,visible=true){
  return '<button data-cmd="'+key+'" aria-label="'+label+'"'+(disabled?' disabled':'')+'>'+icon(key)+(visible?label:'')+'</button>'
}
function actionButton(action,s,primary=false){
  const title=action.type==='settle'?'Pay $'+s.pending+' balance':action.title.replace(/\d{4}-\d{2}-\d{2}/g,date)
  return '<button data-cmd="act-'+action.type+'" class="'+(primary?'primary':'choice')+'">'+safe(title)+icon(primary?'arrow':'plus')+'</button>'
}

function reminder(s,at){
  if(!notice)return ''
  const body=notice(s,at,noticeView)
  const tabs=['overview','billing'].map(view=>'<button data-cmd="view-'+view+'" aria-pressed="'+(noticeView===view)+'">'+(view==='billing'?'Billing':'Overview')+'</button>').join('')
  const empty=s.actor==='guest'?'Sign in to view reminders.':!s.overdue?'No overdue invoice.':'The reminder is hidden in this view.'
  return '<div class="reminder"><div class="tabs" role="group" aria-label="Preview payment reminder">'+tabs+'</div>'+(body||'<p>'+empty+'</p>')+'</div>'
}

function render(){
  const s=snapshot(), at=checkpoint(), changed=edits.length>0
  const available=options(s,at)
  const [title,detail,preferred,second]=story(s,at,available)
  const inBanner=notice&&s.overdue&&s.actor!=='guest'
  const choices=available.filter(a=>!inBanner||!['retry','schedule','payDebt'].includes(a.type))
  const primary=choices.find(o=>o.type===preferred)||(inBanner?null:choices[0])
  const alt=choices.find(o=>o.type===second)
  const remaining=choices.filter(o=>o!==primary&&o!==alt)
  const previous=lab.contains(document.activeElement)?document.activeElement.dataset.cmd:null
  const expanded=lab.querySelector('details')?.open
  const metrics=[
    ['Links',s.links],['Clicks',s.clicks],['Team',s.workspace?(s.member==='joined'?2:1):0],
    ['Rewards','$'+s.pending],['Paid out','$'+s.paid]
  ]
  const actor={owner:'Owner',member:'Teammate',guest:'Guest',invitee:'Invitee'}[s.actor]
  const plan=s.workspace?({ended:'Ended',paid:'Paid',trial:'Trial',free:'Free',paused:'Paused'}[s.plan])+' plan':''
  const controls=drawControl('prev','Previous event',!step||changed,false)+
    drawControl(timer?'pause':'run',timer?'Pause':step===events.length?'Replay':'Play',!events.length||changed)+
    drawControl('next','Next event',step===events.length||changed,false)
  const fork=changed?'<div class="fork"><b>What if</b><ol>'+edits.map(e=>'<li>'+safe(e.label)+'</li>').join('')+'</ol><button data-cmd="undo">Undo last action</button></div>':''
  const timeline=events.map((e,i)=>{
    const n=i+1, selected=n===step
    return '<li><button class="event '+(selected?'current':n<step?'past':'ahead')+'" data-cmd="step-'+n+'" '+(selected?'aria-current="step"':'')+(changed?' disabled':'')+'><i>'+ (n<=step?icon('check'):'')+'</i><span>'+safe(e.label)+'</span><time datetime="'+e.date+'">'+date(e.date)+'</time></button></li>'
  }).join('')
  lab.innerHTML='<div class="player"><span>'+(changed?'What if':date(at))+' <span class="mark">·</span> <span class="progress">'+step+' of '+events.length+'</span></span>'+
    '<div class="buttons">'+controls+'</div>'+drawControl('reset','Reset',!changed&&step===events.length&&!timer)+'</div>'+
    '<div class="panes"><div class="session">'+
    '<section class="hero"><div class="meta"><b>'+actor+'</b>'+(plan?' · '+plan:'')+(s.partners?' · Partners':'')+'</div>'+
    '<h1>'+title+'</h1><p>'+detail+'</p>'+
    '<dl>'+metrics.map(([key,value])=>'<div><dt>'+key+'</dt><dd>'+value+'</dd></div>').join('')+'</dl></section>'+
    reminder(s,at)+fork+'<section class="actions">'+(primary?'<h2>Try a different action</h2>'+actionButton(primary,s,true):'')+
    (alt?actionButton(alt,s):'')+
    (remaining.length?'<details'+(expanded?' open':'')+'><summary>More actions <span>'+remaining.length+'</span>'+icon('down')+'</summary>'+
    remaining.map(a=>actionButton(a,s)).join('')+'</details>':'')+'</section></div>'+
    '<section class="history"><h2>Workspace history</h2>'+
    (changed?'<p>Reset to explore earlier events.</p>':'')+
    (timeline?'<ol>'+timeline+'</ol>':'<p>No recorded events by '+date(at)+'.</p>')+'</section></div>'
  if(previous){
    const replacement=[...lab.querySelectorAll('button:not(:disabled)')].find(b=>b.dataset.cmd===previous)
      ||lab.querySelector('[data-cmd="pause"], [data-cmd="run"], [data-cmd="reset"]')
    replacement?.focus({preventScroll:true})
  }
}

function command(key){
  stop()
  if(key==='run'){
    if(step===events.length)step=0
    timer=setInterval(()=>{
      step++
      if(step===events.length)stop()
      render()
      announce(events[step-1].label)
    },1800)
  }else if(key==='reset')return reset()
  else if(key==='undo')edits.pop()
  else if(key==='prev')step--
  else if(key==='next')step++
  else if(key.startsWith('view-'))noticeView=key.slice(5)
  else if(key.startsWith('step-'))step=Number(key.slice(5))
  else if(key.startsWith('act-')){
    const option=options(snapshot(),checkpoint()).find(o=>o.type===key.slice(4))
    if(!option)return
    edits.push({...option,date:checkpoint()})
  }
  render()
  if(key.startsWith('act-')||key.startsWith('step-')){
    const hero=lab.querySelector('.hero')
    if(hero.getBoundingClientRect().top<0)hero.scrollIntoView({block:'start'})
  }
  announce(edits.at(-1)?.label||events[step-1]?.label||'Starting state')
}

async function load(){
  if(experiment){
    if(experiment.model)({next,options,replay}=await experiment.model())
    if(requested==='notice')({notice}=await import('./variants/notice/billing-notice.mjs'))
    el('variant').textContent=experiment.name
    el('experiment').hidden=false
  }
  const result=await fetch('./customers.json')
  if(!result.ok)throw new Error('Missing workspaces')
  const customers=await result.json()
  for(const c of customers)picker.add(new Option(c.name,c.id))
  picker.value=customers.find(c=>c.id===query.get('workspace'))?.id||experiment?.workspace||'f'
  calendar.value=query.get('at')||experiment?.at||calendar.max
  function update(){
    if(!calendar.value||!calendar.validity.valid)calendar.value=calendar.max
    customer=customers.find(c=>c.id===picker.value)
    el('avatar').textContent=customer.name[0]
    const url=new URL(location.href)
    url.searchParams.set('workspace',customer.id)
    url.searchParams.set('at',calendar.value)
    history.replaceState(null,'',url)
    const back=query.get('back')
    el('home').href='../?at='+(/^\d{4}-\d{2}-\d{2}$/.test(back)?back:calendar.value)
    url.searchParams.delete('experiment')
    el('baseline').href=url.href
    reset()
  }
  picker.addEventListener('change',update)
  calendar.addEventListener('change',update)
  lab.addEventListener('click',e=>{
    const button=e.target.closest('button[data-cmd],button[data-action]')
    if(button&&!button.disabled)command(button.dataset.cmd||'act-'+button.dataset.action)
  })
  update()
  el('picker').hidden=false
}

load().catch(()=>{
  lab.textContent='Unable to load the workspaces. Open the hosted lab or serve the example over HTTP.'
})
