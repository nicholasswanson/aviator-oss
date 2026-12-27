// Recheck references against a changed checkout. The answer key stays outside discovery.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import {run,json} from '../src/model.mjs'
import {applyMap} from '../src/mapping.mjs'
import {activityLog,periodSource} from '../src/period.mjs'
import {model} from '../src/workspace.mjs'
const example=fileURLToPath(new URL('../examples/',import.meta.url))
const [folder,proposal,out]=process.argv.slice(2)
if(!!folder!==!!proposal)throw Error('Supply both a checkout and a proposal, or neither for the example.')
const spec=folder?{root:path.resolve(folder)}:json(path.join(example,'demo.json')).projects[0]
const root=path.resolve(example,spec.root)
const p=run(spec,example)
if(spec.period)p.period=periodSource(path.resolve(example,spec.period),p)
else if(p.checkout)p.period=activityLog(root,p)
const report={version:1,project:p.name,revision:p.head,fingerprint:p.fingerprint,surfaces:p.overview.surfaces.map(s=>({id:s.id,screen:s.name,file:s.file}))}
function summarize(){
  const areas=model.areas(p,model.blank())
  return {goals:areas.map(a=>({name:a.name,reading:a.outcome||null,questions:a.questions,files:a.files,stale:a.stale})),
    unassigned:p.overview.surfaces.filter(s=>!areas.some(a=>a.surfaces.includes(s.id))).map(s=>s.id)}
}
report.baseline=summarize()
applyMap(root,p,proposal?path.resolve(proposal):path.join(example,spec.proposal))
report.withProposal=summarize()
report.reading=p.reading
if(!folder){
  assert.equal(report.withProposal.goals.length,3)
  assert.equal(report.withProposal.unassigned.length,0)
  assert.ok(report.withProposal.goals.every(d=>d.files.includes('deck.mjs')&&!d.stale&&d.questions.length))
  const changed=structuredClone(p)
  changed.overview.stamps['deck.mjs']='modified'
  assert.ok(model.areas(changed,model.blank()).every(d=>d.stale))
}
const result=JSON.stringify(report,null,2)+'\n'
if(out)fs.writeFileSync(out,result,{flag:'wx',mode:0o600})
else process.stdout.write(result)
