import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import vm from 'node:vm'
import {geometryScript,preview} from '../src/preview.mjs'
import {json,run} from '../src/model.mjs'
import {capture,timeline} from '../src/timeline.mjs'

const asset=name=>readFileSync(new URL('../web/'+name,import.meta.url),'utf8')
const catalog=()=>run(json(new URL('../examples/workspace.json',import.meta.url)).projects[0],fileURLToPath(new URL('../examples/',import.meta.url)))

// A lightweight DOM and canvas interface. Exercise the actual shipped script without a browser dependency.
function boot(model, options={}) {
  const elements=new Map(),store=new Map(),events={}
  const node=id=>{
    if(!elements.has(id))elements.set(id,{
      dataset:{},style:{},children:[],firstChild:{},clientWidth:820,clientHeight:440,
      setAttribute(k,v){this[k]=v},
      addEventListener(k,v){events[id+' '+k]=v},
      set innerHTML(text){
        this.body=text
        if(id==='nodes')this.children=Array.from(text.matchAll(/data-node="(\d+)"/g),m=>node('node'+m[1]))
      },
      get innerHTML(){return this.body},
      querySelector:node,
      showModal(){this.open=true},
      close(){this.open=false},
      getContext(){return new Proxy({},{get:(o,k)=>o[k]||(()=>{})})}
    })
    return elements.get(id)
  }
  node('payload').textContent=JSON.stringify(model)
  const env=vm.createContext({
    URL,console:options.console||console,setTimeout:options.schedule||(()=>1),clearTimeout(){},ResizeObserver:class{observe(){}},
    document:{getElementById:node,querySelectorAll:()=>[],addEventListener(k,f){events[k]=f}},
    window:{matchMedia:()=>({addEventListener(){}})},getComputedStyle:()=>({getPropertyValue:()=>''}),
    localStorage:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)}
  })
  if(options.noObserver){env.ResizeObserver=undefined;env.window={addEventListener(){}}}
  if(options.noCanvas)node('canvas').getContext=()=>null
  vm.runInContext(geometryScript+'\n'+asset('timeline.js')+'\n'+asset('app.js'),env)
  const execute=source=>vm.runInContext(source,env)
  const click=dataset=>events.click({target:{closest:()=>({dataset})},detail:0})
  return {execute,node,click,store,events}
}

test('Operate the map, store an intent, move a state, reindex and generate an agent brief',()=>{
  const {execute,node,click,store,events}=boot({projects:[catalog()]})
  assert.match(node('panel').innerHTML,/Return to results/)
  click({step:'open'})
  click({act:'intent'})
  node('decision').value='Preserve the title query <always>.'
  click({act:'remember'})
  assert.match(node('panel').innerHTML,/&lt;always&gt;/)
  click({mode:'custom'})
  const start=execute('graph.nodes[0].x')
  events['world keydown']({target:{dataset:{node:'0'}},key:'ArrowRight',preventDefault(){}})
  assert.ok(execute('graph.nodes[0].x')>start)
  assert.ok(store.size)
  execute("cache.clear(); selectProject(project.id,true)")
  assert.ok(execute('graph.nodes[0].x')>start)
  node('brief').onclick()
  assert.match(node('dialogbody').innerHTML,/Preserve the title query &lt;always&gt;/)
  assert.match(node('dialogbody').innerHTML,/catalog\/read\/open/)
  click({mode:'code'})
  assert.equal(execute('graph.nodes.length'),2)
  assert.equal(execute('graph.edges[0].kind'),'import')
  click({node:'0'})
  assert.match(node('dialogbody').innerHTML,/Open a result/)
  click({tab:'changes'})
  assert.match(node('panel').innerHTML,/no patches/)
})
test('UI links reject redirects to another origin or executable schemes',()=>{
  const {execute}=boot({projects:[catalog()]})
  assert.equal(execute("previewURL('http://localhost:3000','/books').href"),'http://localhost:3000/books')
  assert.equal(execute("previewURL('https://example.com','//elsewhere.org')"),null)
  assert.equal(execute("previewURL('javascript:alert(1)','/')"),null)
  assert.equal(execute("previewURL('https://a:b@example.com','/')"),null)
})
test('Switching projects isolates local corrections and neutralizes HTML in names',()=>{
  const a=catalog(),b={...catalog(),id:'b',name:'<button>bad</button>'}
  const {node,execute,click}=boot({projects:[a,b]})
  node('more').onclick()
  node('name').value='My local name'
  node('group').value='Reading'
  click({act:'rename'})
  assert.match(node('journey').innerHTML,/Reading \/ My local name/)
  execute("selectProject('b')")
  assert.doesNotMatch(node('journey').innerHTML,/My local name/)
  assert.match(node('project').innerHTML,/&lt;button&gt;bad/)
  node('sources').onclick()
  assert.match(node('dialogbody').innerHTML,/2 curated journeys/)
})
test('All views and edges have finite coordinates at phone and desktop sizes',()=>{
  const {node,execute,click}=boot({projects:[catalog()]})
  for(const w of [320,390,880,1440])for(const mode of ['product','code','custom']){
    node('world').clientWidth=w
    click({mode})
    assert.ok(execute("graph.edges.every(e=>e.points.flat().every(Number.isFinite))"))
    assert.ok(node('nodes').children.every(b=>Number.isFinite(parseFloat(b.style.left))))
  }
})

test('Uncommitted work highlights linked states before opening the changes panel',()=>{
  const p=catalog()
  p.changes=[{working:true,files:['app/book.jsx'],steps:['open'],related:[],journeys:['read'],categories:['Interaction'],primary:'Interaction',signal:'Changed anchor'}]
  const {execute,node,click}=boot({projects:[p]})
  assert.match(node('legend').innerHTML,/In progress/)
  assert.equal(execute('graph.nodes.filter(n=>n.changed).length'),2)
  click({tab:'changes'})
  assert.match(node('panel').innerHTML,/Working tree/)
})

test('A reader without JavaScript sees the journey, its decision and a diagram for each project',()=>{
  const {projects}={projects:[catalog(),{...catalog(),name:'Another <project>',id:'second'}]}
  const result=preview({projects})
  assert.ok(result.includes('Look up a book'))
  assert.ok(result.includes('Find a missing title'))
  assert.ok(result.includes('Should the list also restore its scroll position?'))
  assert.ok(result.includes('Another &lt;project&gt;'))
  assert.equal(result.match(/<svg /g).length,2)
  assert.equal(result.match(/<text /g).length,8)
  assert.doesNotMatch(result,/<script|undefined|NaN/)
})
test('The interactive view takes over after paint even without ResizeObserver or matchMedia',()=>{
  const {node}=boot({projects:[catalog()]},{noObserver:true})
  assert.equal(node('interactive').hidden,false)
  assert.equal(node('snapshot').hidden,true)
  assert.ok(node('nodes').children.length)
})
test('A canvas startup failure preserves the readable maps',()=>{
  const {node}=boot({projects:[catalog()]},{noCanvas:true,console:{error(){}}})
  assert.equal(node('interactive').hidden,true)
  assert.equal(node('snapshot').hidden,false)
})

test('Compare automatic suggestions and return to a curated action without mixing reviews',()=>{
  const p=catalog(), other={...catalog(),id:'other'}
  const {node,execute,click}=boot({projects:[p,other],preferDiscovery:true})
  assert.equal(node('mapchoice').hidden,false)
  assert.match(node('panel').innerHTML,/Discovered in source/)
  assert.match(node('panel').innerHTML,/Keep this as a useful journey/)
  click({review:'keep'})
  assert.match(node('panel').innerHTML,/Kept for review/)
  node('compare').onclick()
  assert.match(node('dialogbody').innerHTML,/1 kept · 0 dismissed/)
  assert.match(node('dialogbody').innerHTML,/Open a result/)
  click({origin:'profile',step:'open'})
  assert.equal(node('modal').open,false)
  assert.match(node('panel').innerHTML,/Open a result/)
  assert.doesNotMatch(node('panel').innerHTML,/Kept for review/)
  click({origin:'auto'})
  execute("cache.clear();selectProject('catalog',true)")
  assert.match(node('panel').innerHTML,/Kept for review/)
  execute("selectProject('other')")
  assert.doesNotMatch(node('panel').innerHTML,/Kept for review/)
  execute("data.projects[0].discovery.report.snapshot='changed';selectProject('catalog')")
  assert.match(node('panel').innerHTML,/Recheck this path/)
  click({review:'dismiss'})
  assert.match(node('panel').innerHTML,/Dismissed on this device/)
  click({review:'dismiss'})
  assert.match(node('panel').innerHTML,/Keep this as a useful journey/)
})
test('The read-only preview opens the selected source and the viewer handles no candidates',()=>{
  const p=catalog()
  assert.match(preview({projects:[p],preferDiscovery:true}),/Open book → Back to results/)
  p.discovery.journeys=[]
  const {node}=boot({projects:[p],preferDiscovery:true})
  assert.equal(node('mapchoice').hidden,true)
  assert.match(node('panel').innerHTML,/Return to results/)
  assert.equal(node('interactive').hidden,false)
})

function series(){
  const p=catalog()
  p.repo='example/books'
  const make=(key,n)=>{
    const f=capture(p,'2026-03-0'+n+'T08:00:00Z')
    f.report.snapshot=key
    f.report.head=f.revision=key
    return f
  }
  const empty=make('aaaaaaa',1),old=make('bbbbbbb',2)
  empty.states={};empty.steps={};empty.journeys=[];empty.report.paths=0
  const key=old.journeys[0].focus
  old.steps[key].reading='The earlier reading'
  old.journeys[0].route='/preview'
  const shared=old.steps[key].to
  old.layout[shared]=[.1,.1]
  p.discovery.layout[shared]=[.7,.6]
  p.timeline=timeline(p,[empty,old])
  return p
}

test('Seeking updates evidence and preserves the chosen action, layout and latest review',()=>{
  const p=series(),{node,click,execute}=boot({projects:[p],preferDiscovery:true})
  const selected=p.discovery.journeys[0].path[1]
  click({step:selected})
  click({review:'keep'})
  assert.equal(node('scrub').value,2)
  const origin=execute('JSON.stringify(graph.nodes.map(n=>[n.x,n.y]))')
  node('previous').onclick()
  assert.equal(node('scrub').value,1)
  assert.equal(execute('step.id'),selected)
  assert.equal(execute('JSON.stringify(graph.nodes.map(n=>[n.x,n.y]))'),origin)
  assert.match(node('panel').innerHTML,/blob\/bbbbbbb\//)
  assert.doesNotMatch(node('panel').innerHTML,/Kept for review|Record intent|data-review/)
  assert.equal(node('preview').hidden,true)
  node('brief').onclick()
  assert.match(node('dialogbody').innerHTML,/Historical scan/)
  assert.match(node('dialogbody').innerHTML,/\/preview/)
  node('close').onclick()
  node('sources').onclick()
  assert.equal(node('mt').textContent,'Historical sources')
  node('close').onclick()
  click({mode:'code'})
  assert.equal(execute('graph.edges[0].kind'),'import')
  node('scrub').oninput({target:{value:'0'}})
  assert.equal(node('emptyMap').hidden,false)
  assert.equal(node('nodes').children.length,0)
  assert.equal(node('brief').disabled,true)
  assert.equal(node('snapshot').hidden,true)
  assert.doesNotMatch(node('panel').innerHTML,/Open book|Kept for review/)
  click({at:'1'})
  assert.equal(node('emptyMap').hidden,true)
  assert.equal(execute('step.id'),selected)
  node('latest').onclick()
  assert.equal(node('preview').hidden,false)
  assert.match(node('panel').innerHTML,/Kept for review/)
  node('delta').onclick()
  assert.match(node('dialogbody').innerHTML,/Route moved/)
  assert.match(node('dialogbody').innerHTML,/All snapshots/)
  click({at:'1',path:p.discovery.journeys[0].id})
  assert.match(node('panel').innerHTML,/The earlier reading/)
  click({origin:'profile'})
  assert.equal(node('timeline').hidden,true)
  assert.match(node('panel').innerHTML,/Return to results/)
  click({origin:'auto'})
  assert.equal(node('timeline').hidden,false)
  assert.equal(node('scrub').value,2)
})

test('Playback restarts from the first scan, stops at latest and remains pinned during a local refresh',()=>{
  const timers=[]
  const {node,execute}=boot({projects:[series()],preferDiscovery:true},{schedule:f=>timers.push(f)})
  node('play').onclick()
  assert.equal(node('play')['aria-label'],'Pause timeline')
  assert.equal(node('scrub').value,0)
  timers.shift()()
  assert.equal(node('scrub').value,1)
  timers.shift()()
  assert.equal(node('scrub').value,2)
  assert.equal(node('play')['aria-label'],'Play timeline')
  node('previous').onclick()
  execute("selectProject(project.id,true)")
  assert.equal(execute('project.head'),'bbbbbbb')
  node('play').onclick()
  node('previous').onclick()
  assert.equal(node('play')['aria-label'],'Play timeline')
  assert.equal(node('scrub').value,0)
})
