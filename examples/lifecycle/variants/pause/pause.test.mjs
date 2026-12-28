import test from 'node:test'
import assert from 'node:assert/strict'
import {next, options, replay} from './model.mjs'

const date = '2026-10-31'
const events = (...types) => types.map(type => ({type, date}))
const paid = events('signup', 'setup', 'upgrade')
const step = (state, type) => next(state, {type, date})
const offered = (state, type, day = date) => options(state, day).find(o => o.type === type)

function blocked(state, type) {
  assert.equal(offered(state, type), undefined)
  assert.throws(() => step(state, type), /Action unavailable/)
}

test('a one-month pause can end early or expire without another event', () => {
  const owner = replay(paid, date)
  assert.match(offered(owner, 'pause').title, /2026-11-30/)
  const history = [...paid, ...events('pause')]
  const paused = replay(history, '2026-11-29')
  assert.equal(paused.plan, 'paused')
  assert.equal(paused.pauseUntil, '2026-11-30')
  assert.match(offered(paused, 'resume').title, /2026-11-30/)
  blocked(paused, 'pause')
  blocked(paused, 'activate')
  assert.deepEqual(step(paused, 'resume'), owner)
  assert.deepEqual(replay(history, '2026-11-30'), owner)
  assert.ok(offered(paused, 'activate', '2026-11-30'))
  assert.equal(next(paused, {type:'activate', date:'2026-11-30'}).plan, 'paid')
})

test('an invoice or unpaid commission prevents pausing until settled', () => {
  const owner = replay(paid, date)
  const overdue = step(owner, 'fail')
  blocked(overdue, 'pause')
  assert.ok(offered(overdue, 'schedule'))
  assert.ok(offered(step(overdue, 'retry'), 'pause'))
  const balance = ['activate', 'invite', 'accrue'].reduce(step, owner)
  blocked(balance, 'pause')
  assert.ok(offered(balance, 'schedule'))
  const settled = step(balance, 'settle')
  assert.equal(settled.paid, 80)
  const paused = step(settled, 'pause')
  blocked(paused, 'accrue')
  assert.deepEqual(step(paused, 'resume'), settled)
})

test('cancellation stays reachable before and during pause, including undo', () => {
  const owner = replay(paid, date)
  blocked(step(owner, 'schedule'), 'pause')
  const paused = step(owner, 'pause')
  const cancelling = step(paused, 'schedule')
  assert.deepEqual(step(cancelling, 'undo'), paused)
  const ended = step(cancelling, 'end')
  assert.equal(ended.plan, 'ended')
  assert.equal(ended.pauseUntil, null)
  assert.equal(offered(ended, 'resume', '2026-11-30'), undefined)
})

test('neither pause nor resume is available to teammates', () => {
  const owner = step(replay(paid, date), 'addMember')
  const asMember = state => step(step(state, 'logout'), 'join')
  blocked(asMember(owner), 'pause')
  blocked(asMember(step(owner, 'pause')), 'resume')
})
