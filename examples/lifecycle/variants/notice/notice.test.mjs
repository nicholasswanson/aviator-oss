import test from 'node:test'
import assert from 'node:assert/strict'
import {notice} from './billing-notice.mjs'
import {replay} from '../../model.mjs'
import {readFileSync} from 'node:fs'
const events=JSON.parse(readFileSync(new URL('../../customers.json',import.meta.url))).find(c=>c.id==='e').events
const date='2026-10-06',state=replay(events,date)
for(const view of ['billing','overview']){
 test('owner can cancel and retry in '+view,()=>{
   assert.match(notice(state,date,view),/Retry payment/)
   assert.match(notice(state,date,view),/Schedule cancellation/)
   assert.doesNotMatch(notice(state,'2026-09-30',view),/Schedule cancellation/)
 })
 test('no payment actions for member or guest in '+view,()=>{
   assert.doesNotMatch(notice({...state,actor:'member'},date,view),/button/)
   assert.equal(notice({...state,actor:'guest'},date,view),'')
 })
}
