import {digest,git,testFile} from './source.mjs'

export function parseDiff(data) {
  const files=[]
  for(const chunk of data.split(/^diff --git /m).slice(1)){
    const match=chunk.match(/^[+]{3} b\/(.+)$/m)??chunk.match(/^--- a\/(.+)$/m)
    if(match)files.push({file:match[1].trim(),patch:chunk.slice(chunk.indexOf('\n'))})
  }
  return files
}

export function revisionChange(root,ref) {
  if(!/^[0-9a-f]{7,40}$/i.test(ref))throw new Error('Expected a Git commit ID')
  const [head,parents,time]=git(root,'show','-s','--format=%H%n%P%n%cI',ref).split('\n')
  const base=parents.split(' ')[0]
  if(!base)throw new Error('A history replay needs a parent revision')
  const files=parseDiff(git(root,'diff','--no-ext-diff','--no-textconv','--unified=1',base,head,'--'))
  return {head,base,time,files}
}
function changedLines(patch){
  return patch.split('\n').filter(l=>/^[+-](?![+-]{2})/.test(l)).map(l=>l.slice(1).trim()).filter(Boolean)
}
const clean=s=>s.replace(/\s+/g,'')
// JSX often keeps the handler and all styling on the same line. Eliminate
// pairs differing only in presentation before looking for executable edits.
function behaviorLines(patch){
  const tally=new Map()
  for(const row of patch.split('\n')){
    if(!/^[+-](?![+-]{2})/.test(row))continue
    const code=row.slice(1).replace(/\s+(?:style|className)\s*=\s*(?:"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\})/g,'').trim()
    if(code)tally.set(code,(tally.get(code)||0)+(row[0]==='+'?1:-1))
  }
  return [...tally].filter(([,count])=>count).map(([code,count])=>(count>0?'+':'-')+code).join('\n')
}
function signal(lines) {
  // Compare executable parts of UI handlers independently of surrounding attributes.
  const added=new Set(),removed=new Set()
  for(const l of lines.split('\n')){
    if(!/^[+-](?![+-]{2})/.test(l))continue
    for(const m of l.matchAll(/\bon\w+=\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g)){
      const key=clean(m[0])
      if(key)(l[0]==='+'?added:removed).add(key)
    }
  }
  return [...added].some(k=>!removed.has(k))||[...removed].some(k=>!added.has(k))
}
export function analyzeChange(rev,profile){
  const tags=new Set(),evidence={},touched=[],tests=[],hunks=new Map()
  for (const {file,patch=''} of rev.files) {
    const lines=changedLines(patch)
    hunks.set(file,{text:clean(lines.join('\n')),keys:new Set(lines.filter(l=>l.length>=10).map(digest))})
    if(testFile(file)){tests.push(file);continue}
    if(!lines.length) continue
    if(/\.(css|scss|less)$/.test(file)){tags.add('Presentation');continue}
    if(!/\.(tsx?|jsx?|mjs|py|vue|svelte)$/.test(file))continue
    if(lines.some(l=>/className\s*=|style\s*=\s*\{|<style\b/.test(l)))tags.add('Presentation')
    const changed=behaviorLines(patch)
    if(/history\.(pushState|replaceState|back)|useSearchParams\(|router\.(push|replace)\(/.test(changed)) tags.add('Navigation')
    if(/\.(?:filter|reduce|sort|groupBy)\(|\bSELECT\b|\+=|\bgroup by\b|\buseOptimistic\(/i.test(changed)&&!/\.(tsx|jsx)$/.test(file))tags.add('Data rules')
    if(signal(changed)||/useState[<(]|\bset[A-Z]\w*\(|\bon[A-Z]\w+\(|\buseOptimistic\b/.test(changed.replace(/\bon\w+=\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g,'')))tags.add('Interaction')
  }
  if(tests.length) tags.add('Checks')
  const order=['Data rules','Navigation','Interaction','Presentation','Checks']
  for (const [id,item] of Object.entries(profile.steps)){
    const linked=(item.refs??[]).filter(ref=>hunks.has(ref.file))
    if(!linked.length)continue
    const direct=linked.filter(ref=>{
      const hunk=hunks.get(ref.file)
      return ref.lineKey&&hunk.keys.has(ref.lineKey)||ref.find&&hunk.text.includes(clean(ref.find))
    })
    const key=direct.length?'anchor':'file'
    evidence[id]={match:key,files:[...new Set((direct.length?direct:linked).map(ref=>ref.file))]}
    touched.push(id)
  }
  const categories=order.filter(x=>tags.has(x))
  const direct=touched.filter(k=>evidence[k].match==='anchor')
  // A shared module is context, even when none of its anchors matched.
  const ids=direct
  const paths=profile.journeys.filter(j=>j.path.some(s=>ids.includes(s))).map(j=>j.id)
  return {head:rev.head,base:rev.base,time:rev.time,working:!!rev.working,files:rev.files.map(f=>f.file),primary:categories[0]??'Other',categories,steps:ids,related:touched.filter(s=>!ids.includes(s)),journeys:paths,evidence,
    signal:direct.length?'Changed anchor':touched.length?'Shared file only':'No mapped overlap',
    note:rev.note||null,check:rev.check||null}
}
