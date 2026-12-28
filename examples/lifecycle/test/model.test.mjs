import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {start, options, next, replay} from '../model.mjs'

const customers=JSON.parse(readFileSync(new URL('../customers.json',import.meta.url),'utf8'))
const latest='2026-10-06'
const at=(id,date=latest)=>replay(customers.find(c=>c.id===id).events,date)
const run=(s,...types)=>types.reduce((v,type)=>next(v,{type,date:latest}),s)
const cannot=(s,type,date=latest)=>{
  assert.equal(options(s,date).some(o=>o.type===type),false)
  assert.throws(()=>next(s,{type,date}),/unavailable/)
}

test('every fixture event is eligible on its own date, in order, without changing prior states',()=>{
  assert.deepEqual(customers.map(x=>x.id),[...'abcdefg'])
  for(const c of customers){
    let state=start(), last='2026-01-14'
    for(const e of c.events){
      assert.ok(e.date>last&&e.date<=latest)
      const match=options(state,e.date).find(a=>a.type===e.type)
      assert.equal(match.goal,e.goal)
      assert.equal(match.label,e.label)
      state=next(Object.freeze(state),e)
      assert.deepEqual(at(c.id,e.date),state)
      last=e.date
    }
  }
})

test('signup and link creation alone do not activate a customer',()=>{
  assert.equal(at('a').clicks,0)
  assert.equal(at('b','2026-01-18').links,1)
  assert.equal(at('b','2026-01-24').clicks,0)
  assert.equal(at('b','2026-01-25').clicks,1)
  cannot(start(),'login')
  cannot(at('a'),'click')
  cannot(at('a'),'trial','2026-04-22')
})

test('members can publish links but cannot sign up again, upgrade, cancel, or settle commissions',()=>{
  const member=at('c','2026-04-27')
  assert.equal(member.actor,'member')
  assert.equal(run(member,'create').links,2)
  for(const action of ['signup','upgrade','schedule','settle','login']) cannot(member,action)
  assert.equal(at('c').plan,'paid')
  const team=run(at('f'),'addMember','logout','join')
  cannot(team,'settle')
  assert.equal(run(team,'logout','login','settle').paid,80)
})

test('payment recovery and cancellation have distinct historical gates',()=>{
  const old=at('e','2026-07-22')
  cannot(old,'retry','2026-07-22')
  assert.equal(at('e','2026-07-23').overdue,false)
  cannot(at('e'),'schedule','2026-10-05')
  const ended=run(at('e'),'schedule','end')
  assert.equal(ended.overdue,true)
  cannot(ended,'return')
  assert.equal(run(ended,'payDebt','return').plan,'paid')
})

test('scheduled cancellation allows reversal and retains partner access until term end',()=>{
  const s=at('f','2026-09-11')
  assert.equal(s.plan,'paid')
  assert.equal(s.partners,true)
  assert.equal(s.scheduled,true)
  cannot(run(s,'undo'),'end')
  assert.equal(at('f').plan,'ended')
  assert.equal(at('f').partners,false)
  assert.equal(at('f').pending,80)
  cannot(at('f'),'accrue')
  const paid=run(at('f'),'settle')
  assert.equal(paid.paid,80)
  assert.equal(paid.pending,0)
  cannot(paid,'settle')
  assert.equal(at('f').pending,80)
})

test('a second product and a return both preserve prior tracked links',()=>{
  assert.equal(at('d').partners,true)
  assert.equal(at('d').paid,80)
  assert.equal(at('d').clicks,1)
  assert.equal(at('g','2026-08-14').plan,'ended')
  assert.equal(at('g').plan,'paid')
  assert.equal(at('g').links,1)
})
