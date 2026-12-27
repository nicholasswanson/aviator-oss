// Parse files as data. Never load the target application's modules or configuration.
import {createRequire} from 'node:module'
import {digest, resolveFile, testFile} from './source.mjs'
const require = createRequire(import.meta.url)
let ts
try { ts = require('typescript') }
catch (err) { if(err.code!=='MODULE_NOT_FOUND') throw err }
export const parserVersion=ts?.version
const printer=ts?.createPrinter({removeComments:true})
export function guardKey(guards){
  return digest(JSON.stringify(guards.map(({cond,truth})=>[
    printer.printNode(ts.EmitHint.Expression,strip(cond),cond.getSourceFile()),truth
  ])))
}

export const words = value => (value||'').replace(/([a-z0-9])([A-Z])/g,'$1 $2')
  .replace(/[_-]+/g,' ').replace(/\s+/g,' ').trim().replace(/\b[A-Z][a-z]+/g,s=>s.toLowerCase())
  .replace(/^./,c=>c.toUpperCase())
export function ref(node, role){
  const doc=node.getSourceFile()
  return {file:doc.fileName,line:doc.getLineAndCharacterOfPosition(node.getStart()).line+1,role,
    span:digest(node.getText())}
}
const id=n=>n && ts.isIdentifier(n)?n.text:''
const literal=n=>n && ts.isStringLiteralLike(n)?n.text:undefined
function strip(n){
  while(n && (ts.isParenthesizedExpression(n)||ts.isAsExpression(n)||ts.isNonNullExpression(n)))n=n.expression
  return n
}
function traverse(n,visit){
  if(!n||visit(n)===false)return
  ts.forEachChild(n,c=>{traverse(c,visit)})
}
const isTag=n=>ts.isJsxSelfClosingElement(n)||ts.isJsxOpeningElement(n)
function tag(n){
  n=strip(n)
  return n&&ts.isJsxElement(n)?n.openingElement:n&&isTag(n)?n:null
}
function attr(el,key){
  const a=el?.attributes.properties.find(p=>p.name?.text===key)?.initializer
  return a && ts.isJsxExpression(a)?strip(a.expression):a
}
const labelOf=n=>literal(attr(n,'aria-label'))||literal(attr(n,'label'))||literal(attr(n,'title'))
function textOf(el){
  if(!el||!ts.isJsxElement(el.parent))return ''
  return el.parent.children.filter(ts.isJsxText).map(n=>n.text.trim()).join(' ').trim().slice(0,62)
}
function contains(container,n){
  return !!container&&n.getSourceFile()===container.getSourceFile()&&n.pos>=container.pos&&n.end<=container.end
}
function functionName(n){
  return id(n.name)||(ts.isVariableDeclaration(n.parent)?id(n.parent.name):'')
}
function inspectModule(file,body,files){
  const doc=ts.createSourceFile(file,body,ts.ScriptTarget.Latest,true)
  const m={file,imports:new Map(),functions:new Map(),values:new Map(),locals:new Map(),setters:new Map(),
    hooks:new Map(),elements:[],controls:[],branches:[],labels:new Map(),links:[],defaultName:''}
  if(doc.parseDiagnostics.length)return null
  for(const stmt of doc.statements.filter(ts.isImportDeclaration)){
    const fileRef=resolveFile(files,file,stmt.moduleSpecifier.text)
    if(!fileRef||!stmt.importClause||stmt.importClause.isTypeOnly)continue
    const {name,namedBindings}=stmt.importClause
    if(name)m.imports.set(name.text,{file:fileRef,name:'default'})
    if(namedBindings&&ts.isNamedImports(namedBindings))for(const p of namedBindings.elements)
      m.imports.set(p.name.text,{file:fileRef,name:p.propertyName?.text||p.name.text})
  }
  function visit(n,owner=''){
    if(ts.isExportAssignment(n)&&id(n.expression))m.defaultName=id(n.expression)
    if(ts.isFunctionLike(n)&&n.body){
      const name=functionName(n)
      if(name)m.functions.set(name,n)
      if(n.modifiers?.some(x=>x.kind===ts.SyntaxKind.DefaultKeyword))m.defaultName=name
      if(/^[A-Z]/.test(name))owner=name
    }
    if(ts.isVariableDeclaration(n)&&n.initializer){
      const init=strip(n.initializer)
      if(id(n.name)){
        m.values.set(id(n.name),init)
        m.locals.set(owner+':'+id(n.name),init)
      }
      else if(ts.isCallExpression(init)){
        const hook=id(init.expression)||init.expression.name?.text
        if(hook==='useState'&&ts.isArrayBindingPattern(n.name)){
          const [value,set]=n.name.elements
          if(id(value?.name)&&id(set?.name)){
            m.setters.set(owner+':'+id(set.name),{name:id(value.name),owner,initial:init.arguments[0],node:n})
          }
        }
        if(ts.isObjectBindingPattern(n.name)&&m.imports.has(hook)){
          for(const p of n.name.elements)m.hooks.set(owner+':'+id(p.name),{...m.imports.get(hook),member:id(p.propertyName)||id(p.name)})
        }
      }
    }
    if(ts.isArrayLiteralExpression(n)&&n.elements.length===2){
      const [a,b]=n.elements.map(literal)
      if(a&&b&&b.length<42)m.labels.set(a,b)
    }
    if(ts.isObjectLiteralExpression(n)){
      const value=key=>literal(n.properties.find(p=>id(p.name)===key)?.initializer)
      const href=value('href'),label=value('label')
      if(href?.startsWith('/')&&label)m.links.push({href,label,node:n})
    }
    if(isTag(n)){
      const name=id(n.tagName)
      m.elements.push({el:n,owner,name})
      for(const a of n.attributes.properties){
        if(!/^on(Click|Open|Back|Close|Change|Submit|Select)$/.test(a.name?.text)||!a.initializer?.expression)continue
        const expr=strip(a.initializer.expression)
        const event=a.name.text
        let call=id(expr)
        if(!call)traverse(expr,c=>{if(!call&&ts.isCallExpression(c)&&id(c.expression))call=id(c.expression)})
        const explicit=labelOf(n)||textOf(n)
        const label=explicit||words(call.replace(/^on(?=[A-Z])/,'').replace(/^set(?=[A-Z])/,'Change'))
        const selector=literal(attr(n,'data-testid'))||literal(attr(n,'id'))||literal(attr(n,'name'))
        if(label)m.controls.push({m,el:n,owner,call,event,label,explicit,expr,node:a,selector})
      }
    }
    if(ts.isConditionalExpression(n)&&tag(n.whenTrue))m.branches.push({owner,cond:n.condition,arm:n.whenTrue,node:n})
    if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.AmpersandAmpersandToken&&tag(n.right))
      m.branches.push({owner,cond:n.left,arm:n.right,node:n})
    if(ts.isIfStatement(n)){
      const ret=ts.isBlock(n.thenStatement)?n.thenStatement.statements[0]:n.thenStatement
      if(ret&&ts.isReturnStatement(ret)&&tag(ret.expression))m.branches.push({owner,cond:n.expression,arm:ret.expression,node:n})
    }
    ts.forEachChild(n,c=>{visit(c,owner)})
  }
  visit(doc)
  return m
}
export function parseSources(files){
  if(!ts)return null
  const modules=new Map(), tests=[]
  let skipped=0,bytes=0
  for(const [file,body] of files){
    if(testFile(file)){tests.push({file,body});continue}
    if(!/\.[mc]?[jt]sx?$/.test(file)) continue
    if((bytes+=body.length)>14000000){skipped++;continue}
    const m=inspectModule(file,body,files)
    if(m)modules.set(file,m)
    else skipped++
  }
  return {modules,tests,skipped}
}
const child=(db,m,name)=>db.modules.get(m.imports.get(name)?.file)
export function getPages(db,route){
  const m=db.modules.get(route.file)
  if(!m)return []
  const groups=[],seen=new Set()
  function visit(mod,owner,depth){
    if(!mod||depth>4||seen.has(mod.file+'#'+owner)||seen.size>60)return
    seen.add(mod.file+'#'+owner)
    groups.push({mod,owner})
    for(const item of mod.elements.filter(e=>e.owner===owner&&/^[A-Z]/.test(e.name))){
      const component=child(db,mod,item.name)
      if(component)visit(component,component.defaultName||mod.imports.get(item.name)?.name,depth+1)
      else if(mod.functions.has(item.name))visit(mod,item.name,depth+1)
    }
  }
  visit(m,m.defaultName,0)
  return groups
}
function vars(expr){
  const names=new Set()
  traverse(expr,n=>{
    if(!ts.isIdentifier(n))return
    // A property called "sort" does not read a state variable called "sort".
    if(ts.isPropertyAccessExpression(n.parent)&&n.parent.name===n)return
    if(ts.isPropertyAssignment(n.parent)&&n.parent.name===n)return
    names.add(n.text)
  })
  return names
}
function branchKey(mod,owner,expr){
  const bindings=[...mod.setters.values()].filter(b=>b.owner===owner)
  const term=strip(expr)
  if(ts.isBinaryExpression(term)&&['===','=='].includes(term.operatorToken.getText())){
    const name=id(term.left),value=literal(term.right)
    if(value&&bindings.some(b=>b.name===name))return {name,value}
    return null
  }
  if(!id(term))return null
  const derived=mod.locals.get(owner+':'+id(term))
  const keys=derived&&ts.isCallExpression(derived)&&derived.expression.name?.text==='find'?vars(derived):new Set([id(term)])
  const gate=bindings.filter(b=>keys.has(b.name)&&/^(?:null|false|undefined)?$/.test(b.initial?.getText()||''))
  if(gate.length!==1)return null
  // An edit to a filter can alter a lookup even when its handler no longer
  // clears the selection. Only follow local expressions feeding that lookup.
  const inputs=new Set()
  for(const name of keys){
    if(name===gate[0].name||keys.size>100)continue
    if(bindings.some(b=>b.name===name)){inputs.add(name);continue}
    const init=mod.locals.get(owner+':'+name)
    if(init&&!ts.isFunctionLike(init))for(const other of vars(init))keys.add(other)
  }
  return {name:gate[0].name,inputs}
}
export function gatesFor(db,m,owner){
  const result=[]
  for(const b of m.branches.filter(b=>b.owner===owner)){
    const key=branchKey(m,owner,b.cond)
    if(!key)continue
    const el=tag(b.arm),name=id(el.tagName)
    const component=child(db,m,name)
    const label=labelOf(el)||component?.elements.filter(e=>['section','article','main','dialog'].includes(e.name)).map(e=>labelOf(e.el)).find(Boolean)
    result.push({...b,...key,el,m,component,componentName:name,description:label||words(/^[A-Z]/.test(name)?name:key.name)})
  }
  return result
}
function known(arg,env){
  arg=strip(arg)
  if(!arg)return undefined
  if(ts.isStringLiteralLike(arg))return arg.text
  if(ts.isIdentifier(arg))return env.get(id(arg))
  if(arg.kind===ts.SyntaxKind.NullKeyword)return null
  if(arg.kind===ts.SyntaxKind.FalseKeyword)return false
  if(arg.kind===ts.SyntaxKind.TrueKeyword)return true
}
// Only prune a branch if the arguments at this control rule it out.
// A runtime guard with no known value leaves both possibilities open.
function decision(node,env){
  const n=strip(node)
  if(!ts.isBinaryExpression(n))return typeof known(n,env)==='boolean'?known(n,env):undefined
  const op=n.operatorToken.getText()
  if(op==='&&'||op==='||'){
    const a=decision(n.left,env),b=decision(n.right,env)
    const decisive=op==='||'
    if(a===decisive||b===decisive)return decisive
    return a===b?a:undefined
  }
  const a=known(n.left,env),b=known(n.right,env)
  if(a===undefined||b===undefined)return
  if(op==='===')return a===b
  if(op==='!==')return a!==b
}
export function traceControl(db,control,group){
  const effects=[],refs=[ref(control.node,'Control')],branches=[],seen=new Set()
  // Preserve unresolved runtime conditions across helper calls. Only digests
  // and source locations of the guards can leave the scanner.
  let guards=[]
  function under(cond,truth,visit){
    const previous=guards
    guards=[...guards,{cond,truth}]
    try { visit() } finally { guards=previous }
  }
  const add=(kind,n,details={})=>effects.push({kind,n,guards,...details})
  let budget=550
  const follow=(m,owner,expr,env,args=[],depth=0)=>{
    if(depth>8||!expr||--budget<0)return
    expr=strip(expr)
    if(ts.isIdentifier(expr)){
      const key=expr.text
      const setter=m.setters.get(owner+':'+key)
      if(setter){
        const call=ts.isCallExpression(expr.parent)?expr.parent:null
        const value=strip(call?.arguments[0])
        const record=v=>add('state',call||expr,{m,owner,key:setter.name,value:v,setter:key})
        if(value&&ts.isConditionalExpression(value)){
          const take=decision(value.condition,env)
          if(take!==undefined)record(known(take?value.whenTrue:value.whenFalse,env))
          else{
            under(value.condition,true,()=>record(known(value.whenTrue,env)))
            under(value.condition,false,()=>record(known(value.whenFalse,env)))
          }
        }else record(args[0])
        return
      }
      const value=m.functions.get(key)
      if(value){
        const token=m.file+':'+value.pos
        if(seen.has(token))return
        seen.add(token)
        refs.push(ref(value,'Handler'))
        return follow(m,owner,value,env,args,depth+1)
      }
      const hook=m.hooks.get(owner+':'+key)
      const target=hook||m.imports.get(key)
      if(target){
        const mod=db.modules.get(target.file)
        const name=hook?.member||target.name
        const fn=mod?.functions.get(name)
        if(fn){
          const token=mod.file+':'+fn.pos
          if(seen.has(token))return
          seen.add(token)
          refs.push(ref(fn,hook?'Context handler':'Called function'))
          return follow(mod,mod.defaultName,fn,env,args,depth+1)
        }
      }
      // A button in a child may call a function passed in by the parent.
      const callers=[]
      for(const {mod,owner:outer} of group)for(const item of mod.elements){
        if(item.owner!==outer||item.name!==owner)continue
        if(mod!==m && child(db,mod,item.name)!==m)continue
        const prop=attr(item.el,key)
        if(prop)callers.push({mod,outer,prop})
      }
      const distinct=new Map(callers.map(x=>[x.mod.file+':'+x.prop.getText(),x]))
      if(distinct.size===1){
        const {mod,outer,prop}=[...distinct.values()][0]
        refs.push(ref(prop,'Parent callback'))
        return follow(mod,outer,prop,env,args,depth+1)
      }
      return
    }
    if(!ts.isFunctionLike(expr)||!expr.body)return
    const local=new Map(env)
    expr.parameters.forEach((p,i)=>{if(id(p.name))local.set(id(p.name),args[i])})
    function scan(n){
      if(--budget<0||ts.isFunctionDeclaration(n))return false
      if(ts.isBlock(n)){
        const previous=guards
        for(const stmt of n.statements){
          traverse(stmt,scan)
          if(ts.isReturnStatement(stmt)||ts.isThrowStatement(stmt))break
          if(ts.isIfStatement(stmt)&&!stmt.elseStatement){
            const arm=stmt.thenStatement
            const last=ts.isBlock(arm)?arm.statements.at(-1):arm
            if(!last||!(ts.isReturnStatement(last)||ts.isThrowStatement(last)))continue
            const take=decision(stmt.expression,local)
            if(take===true)break
            if(take===undefined)guards=[...guards,{cond:stmt.expression,truth:false}]
          }
        }
        guards=previous
        return false
      }
      if(ts.isIfStatement(n)||ts.isConditionalExpression(n)){
        const cond=n.expression||n.condition
        const take=decision(cond,local)
        if(take!==undefined){
          if(take)refs.push(ref(cond,'Branch condition'))
          traverse(take?n.thenStatement||n.whenTrue:n.elseStatement||n.whenFalse,scan)
        }else{
          under(cond,true,()=>traverse(n.thenStatement||n.whenTrue,scan))
          under(cond,false,()=>traverse(n.elseStatement||n.whenFalse,scan))
        }
        return false
      }
      if(ts.isBinaryExpression(n)&&['&&','||'].includes(n.operatorToken.getText())){
        const truth=n.operatorToken.getText()==='&&',take=decision(n.left,local)
        traverse(n.left,scan)
        if(take===truth)traverse(n.right,scan)
        else if(take===undefined)under(n.left,truth,()=>traverse(n.right,scan))
        return false
      }
      if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.EqualsToken&&n.left.name?.text==='download')add('download',n)
      if(!ts.isCallExpression(n))return
      const call=n.expression.getText()
      if(/\.history\.(pushState|replaceState|back)$/.test(call))add('history',n,{call:call.split('.').at(-1),m})
      if(/\.searchParams\.(set|delete)$/.test(call))add('query',n,{key:known(n.arguments[0],local)||literal(m.values.get(id(n.arguments[0]))),m,action:call.split('.').at(-1)})
      if(call==='after'&&n.arguments[0]) {
        const fn=n.arguments[0].body
        add('background',n,{name:fn&&ts.isCallExpression(fn)?id(fn.expression):''})
        return false
      }
      if(id(n.expression)){
        const raw=n.arguments.map(a=>known(a,local))
        for(const val of raw)if(typeof val==='string')branches.push(val)
        if(m.imports.has(call)&&!/^use[A-Z]/.test(call))refs.push(ref(n,'Function call'))
        follow(m,owner,n.expression,local,raw,depth+1)
      }
    }
    traverse(expr.body,scan)
  }
  follow(control.m,control.owner,control.expr,new Map())
  return {...control,effects,refs:refs.slice(0,12),branches}
}
export function confirmation(gate,event){
  let result=''
  traverse(gate.arm,n=>{
    if(!ts.isConditionalExpression(n))return
    const test=n.condition
    if(!ts.isBinaryExpression(test)||test.operatorToken.getText()!=='==='||!vars(test.left).has(gate.name))return
    const value=literal(test.right)
    if(!value||!event.branches.length)return
    if(literal(n.whenTrue)&&literal(n.whenFalse))result=literal(event.branches.includes(value)?n.whenTrue:n.whenFalse)
  })
  return result
}
export function inside(gate,control){
  return contains(gate.arm,control.el) || (gate.component===control.m&&gate.componentName===control.owner)
}
export function tabControl(db,g){
  const control=g.m.controls.find(c=>c.owner===g.owner&&g.m.setters.get(g.owner+':'+id(c.expr))?.name===g.name)
  if(!control)return
  const comp=child(db,g.m,id(control.el.tagName))
  const label=comp?.labels.get(g.value)||g.m.labels.get(g.value)||words(g.value)
  if(!comp?.labels.has(g.value)&&!g.m.labels.has(g.value))return
  return {...control,refs:[ref(control.node,'View selector'),ref(g.cond,'Rendered branch')],explicit:label,label:'Show '+label}
}
export function closeFor(db,provider,group){
  for(const item of provider.elements){
    const expr=attr(item.el,'onClose')
    if(!expr)continue
    const mod=child(db,provider,item.name)
    const origin=mod?.controls.find(c=>id(c.expr)==='onClose')
    const c={m:provider,el:item.el,owner:item.owner,node:expr,expr,label:origin?.label||'Close'}
    const result=traceControl(db,c,group)
    if(origin)result.refs.unshift(ref(origin.node,'Close control'))
    if(result.effects.some(e=>e.kind==='history'&&e.call==='back'||e.kind==='query'&&e.action==='delete'))
      return {...result,panel:words(item.name.replace(/Panel$/,''))}
  }
}
export function localAnchor(m,owner){
  return m.elements.filter(e=>e.owner===owner&&['a','Link'].includes(e.name)).map(e=>({
    target:literal(attr(e.el,'href'))?.split(/[?#]/)[0],name:textOf(e.el),node:e.el
  })).filter(e=>e.target?.startsWith('/')&&e.name&&e.name.length<46)
}

export function controlText(c){
  if(c.event==='onBack')return 'Back'
  if(c.event==='onClose')return 'Close'
  return c.label
}
export function pageName(db,route,group){
  const link=[...db.modules.values()].flatMap(m=>m.links).find(l=>l.href===route.url)
  if(link)return link.label
  for(const {mod,owner} of group.slice(0,2)){
    const heading=mod.elements.find(e=>e.owner===owner&&/Heading$/.test(e.name)&&literal(attr(e.el,'title')))
    if(heading)return literal(attr(heading.el,'title'))
    const h1=mod.elements.find(e=>e.owner===owner&&e.name==='h1'&&textOf(e.el))
    if(h1)return textOf(h1.el)
  }
  return route.name
}
export function testFor(db,c,route){
  const cls=literal(attr(c.el,'className'))
  const selectors=[c.explicit,controlText(c),cls && /^[\w-]+$/.test(cls)?'.'+cls:null]
    .filter(s=>s?.length>=4&&s.length<=64)
  if(!selectors.length)return
  for(const test of db.tests){
    if(!test.body.includes(route.url)|| !/\.(click|fill|press|selectOption)\(/.test(test.body))continue
    const lines=test.body.split('\n')
    const at=lines.findIndex(l=>/\.(click|fill|press|selectOption)\(/.test(l)&&!l.trim().startsWith('//')&&
      selectors.some(s=>l.includes("'"+s+"'")||l.includes('"'+s+'"')||s.startsWith('.')&&l.includes(' '+s+"'")))
    if(at>=0)return {file:test.file,line:at+1,role:'Test interaction',span:digest(lines[at].trim())}
  }
}
