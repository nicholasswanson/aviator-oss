import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {next, options, receivableSummary, replay} from './model.mjs'

const customers = JSON.parse(readFileSync(new URL('../../customers.json', import.meta.url)))
const at = (name, date) => replay(customers.find(c => c.name === name).events, date)
const run = (state, ...types) => types.reduce((s, type) => next(s, {type, date:'2026-10-07'}), state)
const denied = (s, type) => {
  assert.equal(options(s, '2026-10-07').some(a => a.type === type), false)
  assert.throws(() => run(s, type), /Action unavailable/)
}

test('an ended program can pay the full reviewed balance only once', () => {
  const ended = at('Juniper', '2026-09-30')
  assert.equal(ended.plan, 'ended')
  assert.deepEqual(receivableSummary(ended), {earned:80, outstanding:80, paid:0})
  for (const action of ['settle', 'confirmPayout', 'accrue']) denied(ended, action)
  const review = run(ended, 'reviewPayout')
  assert.deepEqual(receivableSummary(review), receivableSummary(ended))
  assert.match(options(review).find(a => a.type === 'confirmPayout').title, /\$80/)
  const paid = run(review, 'confirmPayout')
  assert.deepEqual(receivableSummary(paid), {earned:80, outstanding:0, paid:80})
  for (const action of ['reviewPayout', 'confirmPayout', 'accrue']) denied(paid, action)
})

test('a historical payout stays paid and a changed balance needs a new review', () => {
  const paid = at('Tandem', '2026-07-01')
  assert.deepEqual(receivableSummary(paid), {earned:80, outstanding:0, paid:80})
  const changed = run(paid, 'accrue', 'reviewPayout', 'accrue')
  denied(changed, 'confirmPayout')
  const settled = run(changed, 'reviewPayout', 'confirmPayout')
  assert.deepEqual(receivableSummary(settled), {earned:240, outstanding:0, paid:240})
})

test('an owner review cannot carry over to a teammate or a new session', () => {
  const review = run(at('Juniper', '2026-09-30'), 'addMember', 'reviewPayout')
  const member = run(review, 'logout', 'join')
  for (const action of ['settle', 'reviewPayout', 'confirmPayout']) denied(member, action)
  denied(run(member, 'logout', 'login'), 'confirmPayout')
})
