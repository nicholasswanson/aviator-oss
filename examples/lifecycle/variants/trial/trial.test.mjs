import test from 'node:test'
import assert from 'node:assert/strict'
import {next, options, replay} from './model.mjs'

const history = ['signup','setup','trial'].map(type => ({type,date:'2026-04-23'}))
const trial = replay(history, '2026-04-23')
const decisionDay = '2026-05-04'
const expires = '2026-05-07'
const step = (state,type,date=decisionDay) => next(state, {type,date})
const title = (state,type,date=decisionDay) => options(state,date).find(o => o.type === type)?.title

test('owners see both choices in the final three days and can opt into paid', () => {
  assert.equal(trial.trialEndsOn, expires)
  assert.equal(title(trial,'upgrade','2026-05-03'), 'Upgrade to paid')
  assert.equal(title(trial,'schedule','2026-05-03'), 'Schedule cancellation')
  assert.match(title(trial,'upgrade'), /paid.*2026-05-07/)
  assert.match(title(trial,'schedule'), /Decline renewal.*2026-05-07/)
  assert.equal(step(trial,'upgrade').plan, 'paid')
  assert.equal(replay([...history,{type:'upgrade',date:decisionDay}], expires).plan, 'paid')
})

test('pending cancellation blocks conversion until explicitly reversed', () => {
  for (const date of ['2026-04-30', decisionDay]) {
    const declined = step(trial,'schedule',date)
    assert.equal(declined.plan, 'trial')
    assert.equal(title(declined,'upgrade'), undefined)
    assert.equal(title(declined,'schedule'), undefined)
    assert.throws(() => step(declined,'upgrade'), /Action unavailable/)
    assert.equal(step(declined,'end').plan, 'free')
    assert.equal(step(declined,'undo').plan, 'trial')
    assert.equal(step(step(declined,'undo'),'upgrade').plan, 'paid')
  }
})

test('declining and doing nothing both return to free without a second trial', () => {
  for (const events of [history, [...history,{type:'schedule', date:decisionDay}]]) {
    assert.equal(replay(events, '2026-05-06').plan, 'trial')
    const expired = replay(events, expires)
    assert.equal(expired.plan, 'free')
    assert.equal(expired.scheduled, false)
    assert.equal(title(expired,'trial',expires), undefined)
    assert.throws(() => step(expired,'trial',expires), /Action unavailable/)
  }
  assert.equal(title(trial,'schedule',expires), undefined)
  assert.equal(step(trial,'create',expires).plan, 'free')
})

test('a teammate cannot choose either billing action', () => {
  const member = ['addMember','logout','join'].reduce((s,type) => step(s,type), trial)
  for (const type of ['upgrade','schedule']) {
    assert.equal(title(member,type), undefined)
    assert.throws(() => step(member,type), /Action unavailable/)
  }
})
