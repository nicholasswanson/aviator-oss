  // Hand-authored illustrations, never imported app code, historical
  // screenshots or activity data. All mutations are local to this tab.
  function drawExample(body,kind,state,control,action=''){
    const demo=state.demo??={folders:['Links','Campaigns','Brand assets','Product launches','Social','Partnerships'],query:'',page:0}
    const button=(label,id,cls)=>control('demo-'+id,html(label),cls)
    const heading=(name,tools='')=>'<div class="sc-heading"><h2>'+html(name)+'</h2>'+tools+'</div>'
    const panel=markup=>{body.innerHTML='<div class="sc-demo">'+markup+'</div>'}
    const row=(text,detail)=>'<div class="sc-row"><b>'+html(text)+'</b><span>'+html(detail)+'</span></div>'
    const pills=(list,choice)=>'<div class="sc-tabs">'+many(list,(v,i)=>button(v,'tab'+i,choice===i?'sc-chosen':''))+'</div>'
    if(action.startsWith('tab'))demo.tab=Number(action.slice(3))
    const tab=demo.tab||0
    const back=button('← Folders','back')
    if(action==='back'){delete demo.folder;demo.query='';demo.page=0}
    if(action.startsWith('open')){demo.folder=Number(action.slice(4));demo.query='';demo.page=0}
    if(action==='add'){
      panel(heading('New folder',back)+'<form class="sc-new"><label>Folder name<input autocomplete="off" maxlength="38" required placeholder="Spring launch"></label>'+
        '<p role="status">Only added to this example.</p><button class="sc-solid">Create folder</button></form>')
      const form=body.querySelector('form'),input=form.querySelector('input')
      form.onsubmit=e=>{
        e.preventDefault()
        const name=input.value.trim()
        if(!name||demo.folders.some(f=>f.toLowerCase()===name.toLowerCase())){
          form.querySelector('p').textContent='Choose a unique folder name.'
          return
        }
        demo.folders.splice(1,0,name)
        drawExample(body,kind,state,control,'back')
      }
      input.focus({preventScroll:true})
      return
    }
    const sets={
      'Links':['welcome','sign-up','events','guides','press','join'],
      'Campaigns':['summer','newsletter','fall-sale','launch'],
      'Brand assets':['logo','press-kit','photos'],
      'Product launches':['announce','new','beta','changelog','tour'],
      'Social':['instagram','posts','news','linkedin'],
      'Partnerships':['referrals','partner-kit']
    }
    const list=name=>Object.hasOwn(sets,name)?sets[name]:[]
    if(['folders','links','tags','members','folder-members'].includes(kind)){
      const folders=kind==='folders'&&demo.folder==null
      const folder=demo.folders[demo.folder]
      const tags=kind==='tags',people=kind.endsWith('members')
      const headingText=folder||(folders?'Folders':tags?'Tags':people?kind==='members'?'Members':'Folder members':'Links')
      const rows=folders?demo.folders:people?['Noa Lane','Ellis Taylor','Ari West']:tags?['Launch','Partner','Social','Organic']:
        (folder?list(folder):Object.values(sets).flat()).map(slug=>'dub.sh/'+slug)
      const noun=folders?'folders':people?'members':tags?'tags':'links'
      panel(heading(headingText,folders?button('+ Add folder','add','sc-solid'):folder?back:'')+
        '<div class="sc-search">'+icon('search')+'<input type="search" aria-label="Search '+noun+'" placeholder="Search '+noun+'…" autocomplete="off" value="'+html(demo.query)+'"></div>'+
        '<div class="sc-results"></div><div class="sc-pages"></div>')
      const search=body.querySelector('input'),results=body.querySelector('.sc-results')
      const update=()=>{
        const small=screenSize(bounds.W,bounds.H).h<312
        const size=folders?(bounds.W<560?2:3)*(small?1:2):small?1:3
        const matches=rows.map((name,i)=>({name,i})).filter(r=>r.name.toLowerCase().includes(demo.query.toLowerCase().trim()))
        demo.page=clamp(demo.page,0,Math.max(0,Math.ceil(matches.length/size)-1))
        const start=demo.page*size
        const cards=many(matches.slice(start,start+size),({name,i})=>{
          if(!folders)return row(name,people?i?'Member':'Owner':tags?(i+1)+' links':(i+2)*31+' clicks')
          const total=list(name).length
          return control('demo-open'+i,'<span>'+icon('box')+(i===0?'<small>Default</small>':'')+'</span><b>'+html(name)+'</b>'+
            '<span class="sc-count">'+stat(total,'link')+'</span>','sc-folder')
        })
        results.innerHTML=matches.length?'<div class="'+(folders?'sc-folders':'sc-rows')+'">'+cards+'</div>':'<p>'+(rows.length?'No matching '+noun:'This folder is empty')+'</p>'
        body.querySelector('.sc-pages').innerHTML=matches.length?'<span>'+(start+1)+'–'+Math.min(start+size,matches.length)+' of '+matches.length+' '+noun+'</span>'+
          (start?button('Previous','prev'):'')+(start+size<matches.length?button('Next','next'):''):''
      }
      search.oninput=()=>{demo.query=search.value;demo.page=0;update()}
      if(action==='prev')demo.page--
      if(action==='next')demo.page++
      update()
      return
    }
    if(kind==='clicks'||kind==='revenue'){
      const clicks=kind==='clicks'
      const values=[12,24,18,49,30,24,61,43,80,32,54,46,51,70,92,63,38,42,85,76,50,52,74,67,49,56,99,72,80,68].slice(tab?0:-7)
      const unit=clicks?' clicks':' revenue'
      const total=(clicks?'':'$')+values.reduce((a,b)=>a+b,0)
      panel(heading(clicks?'Link analytics':'Partner analytics',pills(['7 days','30 days'],tab))+
        '<h2>'+total+unit+'</h2><div class="sc-chart">'+many(values,v=>'<i style="height:'+v+'%" title="'+v+unit+'"></i>')+'</div>')
      return
    }
    if(kind==='plans'||kind==='billing'||kind==='products'){
      const products=kind==='products'
      const names=products?['Links','Partners']:['Free','Pro','Business']
      panel(heading(products?'Choose a product':kind==='billing'?'Billing':'Select a plan')+
        pills(names,tab)+row(names[tab],(products?['Short links and analytics','Manage a partner program']:['Personal links','Advanced link management','Workspace controls'])[tab])+
        '<p>'+html(names[tab])+' selected in this example.</p>')
      return
    }
    // No credential fields, email dispatch or authentication in an example.
    const login=kind==='login'
    if(action==='email')demo.sent=true
    panel('<div class="sc-auth">'+heading(login?'Sign in to Dub':'Create your account')+
      (demo.sent?'<p>Example email ready for alex@example.com. Nothing was sent.</p>':row('Email','alex@example.com')+
      button('Continue with email','email','sc-solid'))+'</div>')
  }
