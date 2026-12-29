  // Mount individual boards in world space. Frame updates change transforms,
  // never form contents, running apps or the user's selection.
  const boardMemory=new Map(),boards=new Map(),selections=new Map()
  const variantKey=page=>JSON.stringify([p.id,page.url])
  const selectedVariant=page=>selections.get(variantKey(page))||page.capture?.key
  function projectBoards(){
    const ratio=cam.z/layout.levels[3],{W,H}=bounds
    for(const n of model.screens){
      n.board=null
      if(absent||selection||ratio<=.33||!matchesRoute(n))continue
      const rect=screenGeometry(n,ratio,W,H)
      const {left,top,w,h,scale}=rect
      if(left+w*scale<0||left>W||top+h*scale<0||top>H)continue
      n.board=rect
    }
  }
  function placeBoards(){
    const opacity=progress(cam.z/layout.levels[3],.33,.62)
    const used=new Set()
    if(opacity>.001){
      for(const n of model.screens){
        if(!n.board)continue
        const {left,top,w,h,scale}=n.board
        const id=n.key
        used.add(id)
        let board=boards.get(id)
        if(!board){
          board=createBoard(n)
          boards.set(id,board)
          $('mp-surfaces').append(board.el)
        }
        const {el}=board
        const miniature=scale<.72
        if(board.miniature!==miniature){
          board.miniature=miniature
          el.classList.toggle('miniature',miniature)
          el.querySelector('.sc-content').inert=miniature
          board.lock()
        }
        if(!board.sized){
          el.style.width=w+'px'
          el.style.height=h+'px'
          board.sized=true
        }
        el.style.opacity=opacity
        el.style.transform='translate3d('+left+'px,'+top+'px,0) scale('+scale+')'
        const file=inspect?.parent===n?inspect:null
        if(board.file!==file){board.file=file;board.sources(file)}
      }
    }
    for(const [id,board] of boards)if(!used.has(id)){
      board.el.remove()
      boards.delete(id)
    }
  }
  function lockBoards(){
    for(const board of boards.values())board.lock()
  }
  function resetBoards(){
    boards.clear()
    $('mp-surfaces').replaceChildren()
  }
  function createBoard(n){
    const page=n.page,key=screenKey(p,page)
    if(!boardMemory.has(key))boardMemory.set(key,{})
    const state=boardMemory.get(key)
    const base=page.capture,mode=bounds.W<=600?'phone':'desktop'
    const selected=selectedVariant(page)
    const variants=base?.variants||[]
    const chosen=variants.find(v=>v.key===selected)
    const capture=selected?(chosen?{...base,desktop:null,phone:null,...chosen}:null):base
    function chooser(){
      if(!variants.length||variants.length===1&&chosen)return
      const field=document.createElement('select')
      field.className='sc-variant'
      field.setAttribute('aria-label','Screen or state')
      if(!chosen)field.add(new Option('Unavailable here','',true,true))
      for(const v of variants){
        const text=(v.url===page.url||v.url.startsWith('/__aviator_unknown_')?v.state||'Default':v.label)
        field.add(new Option(text+(v[mode]?'':' · unavailable'),v.key,false,v.key===selected))
      }
      field.title=field.selectedOptions[0]?.text||'Screen or state'
      field.addEventListener('change',()=>{
        if(!field.value)return
        selections.set(variantKey(page),field.value)
        buildSpace(true)
      })
      bar.prepend(field)
    }
    const builtIn=!data.live&&data.projects[0].editions&&bundledScreen(p,page)
    const el=document.createElement('section')
    el.className='sc-board'+(book?.explored?' sc-explored':'')
    el.setAttribute('aria-label',page.name+' interface')
    el.innerHTML='<div class="sc-content"><div class="sc-title"></div><div class="sc-window"></div><div class="sc-foot"></div></div>'+
      btn('Zoom to '+n.label,'locate',n.key,'sc-enlarge')
    const bar=el.querySelector('.sc-title'),body=el.querySelector('.sc-window'),foot=el.querySelector('.sc-foot')
    const control=(action,label,cls='')=>'<button type="button" data-sc="'+action+'" class="'+cls+'">'+label+'</button>'
    const external=(url,label)=>'<a href="'+html(url)+'" target="_blank" rel="noopener noreferrer">'+html(label)+' ↗</a>'
    function sources(file){
      const path=file?.file||page.file
      const url=path&&sourceUrl(path,file?null:page.line)
      const line=path?url?external(url,path.split('/').at(-1)):data.live?btn('View source','source',path):html(path.split('/').at(-1)):''
      const trail=file?path:page.url||page.name
      foot.innerHTML='<span class="sc-path" title="'+html(trail)+'"><bdi>'+html(trail)+'</bdi></span>'+
        (file?btn('Screen','locate',n.key):'')+
        (line?'<span class="sc-code" title="'+html(path)+'">'+line+'</span>':'')+
        (p.head&&/^[a-f0-9]{40}$/.test(p.head)&&p.repo?'<span class="sc-rev">'+external('https://github.com/'+p.repo+'/commit/'+p.head,short(p.head))+'</span>':book?.localHistory?'<span class="sc-rev" title="'+html(p.head)+'">'+html(short(p.head))+'</span>':'')+
        btn('Start program','new',n.goals[0],'sc-program')
    }
    function lock(){
      const frame=body.querySelector('iframe')
      const scroll=body.querySelector('.sc-scroll')
      if(scroll){
        el.classList.remove('sc-active')
        scroll.tabIndex=-1
        bar.querySelector('[data-sc=inspect]').textContent='Scroll screen'
        return
      }
      if(!frame||frame.inert)return
      el.classList.remove('sc-active')
      frame.inert=true
      bar.querySelector('[data-sc=interact]').textContent='Interact'
    }
    function connect(){
      const value=state.url||previewURL(read(localKey()+'.preview','')||p.preview,page.url||'/')?.href||''
      bar.innerHTML='<strong>Connect '+html(page.name)+'</strong>'
      body.innerHTML='<form class="sc-connect"><h3>Show your running app</h3>'+
        '<p>Paste the full URL of this screen in a trusted preview. Replace any route parameters with real values.</p>'+
        '<input type="url" required autocomplete="off" aria-label="Screen URL" placeholder="https://preview.example.com/…" value="'+html(value)+'">'+
        '<button class="sc-solid">Connect screen</button><p role="status">This tab only. If embedding is blocked, use Open.</p></form>'
      const form=body.firstElementChild,input=form.querySelector('input')
      form.onsubmit=event=>{
        event.preventDefault()
        const url=screenURL(input.value,location.origin)
        if(!url){
          form.querySelector('[role=status]').textContent='Use an HTTPS or localhost app on a separate origin, with a concrete path and no credentials.'
          return
        }
        state.url=url.href
        render()
      }
    }
    function render(){
      el.classList.remove('sc-active')
      if(book){
        const src=captureSource(capture,mode)
        const missing=reason=>{
          el.classList.add('sc-unavailable')
          delete el.dataset.head
          delete el.dataset.route
          bar.innerHTML='<strong>'+html(page.name)+' · '+displayDate(at)+'</strong>'
          chooser()
          body.innerHTML='<div class="sc-empty"><b>'+html(reason)+'</b>'+
            (model.screens.some(recordedHere)?btn('View recorded screens','recorded','','sc-solid'):'')+'</div>'
        }
        if(!src){
          const gap=base?.gaps?.find(g=>g.phase!=='states'&&(!g.mode||g.mode===mode)&&(!chosen||chosen.url===g.url))
          missing(gap?.reason||'No '+mode+' capture at this revision')
          return
        }
        el.dataset.head=capture.head
        el.dataset.route=capture.route
        if(capture.url)el.dataset.instance=capture.url
        const label=(capture.kind==='component'?'Component render':'App capture')+(capture.fixture?' · Sample data':'')
        bar.innerHTML='<strong title="'+label+' · '+html(short(p.head))+'">'+label+
          '<span class="sc-date"> · '+displayDate(at)+'</span></strong>'+control('inspect','Scroll screen')
        chooser()
        const button=bar.querySelector('[data-sc=inspect]')
        button.hidden=true
        const scroll=document.createElement('div')
        scroll.className='sc-scroll'
        scroll.tabIndex=-1
        const img=new Image()
        img.draggable=false
        img.alt=page.name+' on '+displayDate(at)+' · '+label
        img.onload=()=>{
          const more=scroll.scrollHeight>scroll.clientHeight+1
          button.hidden=!more
          scroll.classList.toggle('more',more)
          if(more&&n.scrollTop)scroll.scrollTop=n.scrollTop
        }
        img.onerror=()=>missing('Capture unavailable at this revision')
        scroll.append(img)
        body.replaceChildren(scroll)
        img.src=src
        // Warm adjacent frames. Only the exact current capture enters the DOM.
        for(const i of [at-1,at+1]){
          const next=n.visual?.shots[i]
          if(next&&next!==src)(new Image()).src=next
        }
      }else if(state.url||builtIn){
        const src=state.url||builtIn
        const label=builtIn?'Bundled app':'Unverified build · '+new URL(src).host
        bar.innerHTML='<strong title="'+html(label)+'">'+html(label)+'</strong>'+control('interact','Interact')+
          external(src,'Open')+(builtIn?'':control('disconnect','Disconnect'))
        const frame=document.createElement('iframe')
        frame.title=page.name+' preview'
        frame.referrerPolicy='no-referrer'
        frame.sandbox=builtIn?'allow-scripts allow-same-origin allow-forms':'allow-scripts allow-forms'
        if(!builtIn)frame.setAttribute('credentialless','')
        frame.inert=true
        frame.src=src
        body.replaceChildren(frame)
      }else connect()
    }
    el.addEventListener('click',event=>{
      if(shifted)return
      const button=event.target.closest('[data-sc]')
      if(!button)return
      const action=button.dataset.sc
      if(action==='disconnect'){delete state.url;render()}
      if(action==='inspect'){
        if(el.classList.contains('sc-active')){lock();container.focus({preventScroll:true});return}
        stopCamera()
        el.classList.add('sc-active')
        const scroll=body.querySelector('.sc-scroll')
        scroll.tabIndex=0
        scroll.focus({preventScroll:true})
        button.textContent='Back to map'
      }
      if(action==='interact'){
        const frame=body.querySelector('iframe')
        if(!frame.inert){lock();container.focus({preventScroll:true});return}
        stopCamera()
        frame.inert=false
        el.classList.add('sc-active')
        button.textContent='Back to map'
      }
    })
    render()
    return {el,lock,sources}
  }
