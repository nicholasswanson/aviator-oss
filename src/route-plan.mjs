// Static discovery only. Read literals, imports and syntax. Never load app modules.
import ts from 'typescript'
import path from 'node:path'
import {readSources,testFile} from './source.mjs'
const {dirname,join}=path.posix
const clean=url=>'/'+url.split('/').filter(Boolean).join('/')
const unwrap=node=>{
  while(node&&(ts.isAsExpression(node)||ts.isSatisfiesExpression(node)||ts.isParenthesizedExpression(node)))node=node.expression
  return node
}
function visit(node,fn){
  if(!node||fn(node)===false)return
  ts.forEachChild(node,n=>{visit(n,fn)})
}

export function matchesPath(pattern,pathname){
  if(pattern==='*')return false
  const parts=clean(pathname).slice(1).split('/').filter(Boolean)
  const keys=pattern.split('/').filter(Boolean)
  for(const [i,key] of keys.entries()){
    if(key.startsWith('[[...'))return true
    if(!parts[i])return false
    if(key.startsWith('[...')||key==='*')return true
    if(!/^(\[|:)/.test(key)&&parts[i]!==key)return false
  }
  return keys.length===parts.length
}

export function routePlan(root,framework){
  const {files,skipped}=readSources(root)
  const result=[],prefixes=new Set(),modules=new Map()
  const add=(route,file,source=file,meta={})=>{
    if(!file||!files.has(file)||route==null||/[\\?#\x00-\x1f]/.test(route))return
    if(route==='*'&&result.some(r=>r.file===file))return
    if(result.some(r=>r.route===route&&r.file===file))return
    result.push({route,file,source,...meta})
  }
  if(framework==='next'){
    for(const [file,t] of files)if(/middleware/.test(file)){
      for(const m of t.matchAll(/\brewrite\(\s*new URL\(\s*\x60(\/[a-z0-9.-]+)\$\{(?:fullPath|pathname|path|url\.pathname)\}/gi))prefixes.add(m[1])
    }
    for(const [file] of files){
      if(testFile(file))continue
      const key=file.replace(/^src\//,'')
      if(/^app\/(?:.*\/)?page\.[jt]sx?$/.test(key)){
        let url=clean(key.split('/').slice(1,-1).filter(s=>!s.startsWith('(')&&!s.startsWith('@')).join('/'))
        const prefix=[...prefixes].find(p=>url===p||url.startsWith(p+'/'))
        add(prefix?url.slice(prefix.length)||'/':url,file,file,prefix?{prefix}:{})
      }
      if(/^pages\/(?!api\/|_).+\.[jt]sx?$/.test(key)){
        const url=clean(key.slice(6).replace(/\.[jt]sx?$/,'').replace(/(^|\/)index$/,''))
        add(url,file)
      }
      if(/^app\/not-found\.[jt]sx?$/.test(key))add('*',file)
    }
  }
  function resolve(file,id){
    if(!id)return
    const base=id.startsWith('.')?join(dirname(file),id):id
    for(const p of [base,base.replace(/^[@~]\//,'src/'),base.replace(/^[@~]\//,''),'src/'+base]){
      for(const ext of ['','.tsx','.ts','.jsx','.js','/index.tsx','/index.ts','/index.jsx','/index.js'])if(files.has(p+ext))return p+ext
    }
  }
  function module(file){
    if(modules.has(file))return modules.get(file)
    const root=ts.createSourceFile(file,files.get(file),ts.ScriptTarget.Latest,true)
    const m={root,bindings:new Map(),imports:new Map()}
    modules.set(file,m)
    visit(root,node=>{
      if(ts.isVariableDeclaration(node)&&ts.isIdentifier(node.name))m.bindings.set(node.name.text,node.initializer)
      if(ts.isImportDeclaration(node)){
        const target=resolve(file,node.moduleSpecifier.text),clause=node.importClause
        if(!target||!clause||clause.isTypeOnly)return
        if(clause.name)m.imports.set(clause.name.text,{target,key:'default'})
        for(const s of clause.namedBindings?.elements||[])m.imports.set(s.name.text,{target,key:s.propertyName?.text||s.name.text})
      }
    })
    return m
  }
  const prop=(n,k)=>n?.properties?.find(p=>p.name?.text===k)?.initializer
  function value(node,file,depth=0){
    if(!node||depth>14)return
    const n=unwrap(node),m=module(file)
    if(ts.isIdentifier(n)){
      const ref=m.imports.get(n.text)
      return ref?value(module(ref.target).bindings.get(ref.key),ref.target,depth+1):value(m.bindings.get(n.text),file,depth+1)
    }
    if(ts.isPropertyAccessExpression(n)){
      const owner=value(n.expression,file,depth+1)
      return owner&&value(prop(owner.n,n.name.text),owner.file,depth+1)
    }
    return {n,file}
  }
  function pageFile(elem,file){
    const m=module(file)
    let source
    visit(elem,n=>{
      if(ts.isCallExpression(n)&&n.expression.kind===ts.SyntaxKind.ImportKeyword){
        const f=resolve(file,n.arguments[0]?.text)
        if(f)source=f
      }
    })
    if(source)return source
    visit(elem,n=>{
      if(!ts.isJsxSelfClosingElement(n)&&!ts.isJsxOpeningElement(n)&&n!==elem)return
      const tag=n.tagName?.getText()||n.text
      const imported=m.imports.get(tag)
      if(imported)source=imported.target
      const init=m.bindings.get(tag)
      if(init&&ts.isCallExpression(init)&&init.getText().includes('import('))source=pageFile(init,file)||source
    })
    return source
  }
  function walkObject(o,file,parent='',protectedParent=false){
    const index=prop(o,'index')?.kind===ts.SyntaxKind.TrueKeyword
    const pattern=value(prop(o,'path'),file)?.n
    const child=prop(o,'children')
    if(pattern&&!ts.isStringLiteralLike(pattern))return
    if(!pattern&&prop(o,'path')&&!index)return
    const part=pattern?.text||''
    const url=part==='*'?'*':clean(part.startsWith('/')?part:parent+'/'+part)
    const element=prop(o,'lazy')||prop(o,'element')||prop(o,'Component')
    const guarded=protectedParent||/ProtectedRoute|RequireAuth|AuthGuard/.test(element?.getText()||'')
    if(child){
      const list=value(child,file)
      if(list?.n&&ts.isArrayLiteralExpression(list.n))for(const item of list.n.elements)walkObject(item,list.file,url,guarded)
    }
    if(!child&&element&&(pattern||index)){
      const source=pageFile(element,file)
      add(url,source||file,file,{guarded})
    }
  }
  if(framework==='vite')for(const [file,t] of files){
    if(testFile(file)||!/\.[jt]sx?$/.test(file)||!/(?:\b(?:element|lazy|Component)\s*:|<Route\b)/.test(t))continue
    const m=module(file)
    visit(m.root,node=>{
      if(ts.isObjectLiteralExpression(node)&&(prop(node,'children')||prop(node,'element')||prop(node,'lazy')||prop(node,'Component'))){
        walkObject(node,file)
        return false
      }
      if((ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node))&&node.tagName.getText()==='Route'){
        const attr=(n,k)=>n.attributes.properties.find(a=>a.name?.text===k)
        const part=n=>{
          const a=attr(n,'path')?.initializer
          return value(a?.expression||a,file)?.n?.text
        }
        const seg=part(node),elem=attr(node,'element')?.initializer?.expression
        if(!elem||seg==null&&!attr(node,'index'))return
        const parts=[seg||'']
        for(let x=node.parent;x;x=x.parent)if(ts.isJsxElement(x)&&x.openingElement!==node&&x.openingElement.tagName.getText()==='Route')parts.unshift(part(x.openingElement)||'')
        add(seg==='*'?'*':clean(parts.join('/')),pageFile(elem,file)||file,file)
      }
    })
  }
  if(!result.length&&files.has('index.html'))add('/','index.html')
  return {routes:result.sort((a,b)=>Number(a.route==='*')-Number(b.route==='*')||a.route.localeCompare(b.route)),skipped:skipped.length}
}
