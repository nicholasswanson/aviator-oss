import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {joinInvitedWorkspace, next, options, replay, start} from './model.mjs'

const date = '2026-10-07'
const run = (state, ...types) => types.reduce((s, type) => next(s, {type, date}), state)
const workspace = run(start(), 'signup', 'setup', 'create', 'trial')
const invited = run(workspace, 'addMember')

test('a signed-in invitee can join the existing team without signing the owner out', () => {
  const {owner, teammate} = joinInvitedWorkspace(invited)
  assert.deepEqual(owner, {...invited, member:'joined'})
  assert.equal(run(owner, 'upgrade').plan, 'paid')
  assert.deepEqual(teammate, run(invited, 'openInvite', 'join'))
  assert.equal(teammate.actor, 'member')
  assert.equal(run(teammate, 'create').links, 2)
  assert.throws(() => joinInvitedWorkspace(owner), /Action unavailable/)
  assert.throws(() => joinInvitedWorkspace(workspace), /Action unavailable/)
})

test('the invitee cannot use workspace tools before joining or obtain billing access', () => {
  const invitee = run(invited, 'openInvite')
  assert.throws(() => run(invitee, 'create'), /Action unavailable/)
  const joined = run(invitee, 'join')
  const signedOut = run(joined, 'logout')
  for (const state of [invitee, joined, signedOut, run(signedOut, 'memberLogin')]) {
    for (const type of ['login', 'upgrade', 'schedule', 'addMember']) {
      assert.equal(options(state, date).some(a => a.type === type), false)
      assert.throws(() => run(state, type), /Action unavailable/)
    }
    assert.throws(() => joinInvitedWorkspace(state), /Action unavailable/)
  }
})

test('the original guest acceptance and owner login still replay', () => {
  const customers = JSON.parse(readFileSync(new URL('../../customers.json', import.meta.url)))
  const {events} = customers.find(c => c.name === 'New Mill')
  assert.equal(replay(events, '2026-04-27').actor, 'member')
  assert.equal(replay(events, '2026-05-01').actor, 'owner')
})
