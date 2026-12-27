import test from 'node:test'
import assert from 'node:assert/strict'
import {starter, mastered, add, rate, restart} from '../deck.mjs'

test('Duplicate words preserve the original card', () => {
  const deck = add([], ' Nube ', ' cloud ')
  assert.throws(() => add(deck, 'nUbE ', 'fog'), /already/)
  assert.equal(deck[0].meaning,'cloud')
  assert.throws(() => add(deck, 'agua', '  '), /meaning/)
})

test('A miss breaks the streak and later successes count from zero', () => {
  const reset = rate(starter(), 'marea',false)
  assert.equal(reset.at(-1).streak,0)
  const once = rate(reset,'marea',true)
  assert.equal(mastered(once.at(-1)),false)
  const twice = rate(once,'marea',true)
  assert.equal(mastered(twice.at(-1)),true)
  assert.throws(() => rate(twice,'marea',false), /practice/)
})

test('A returning word goes to the front of the deck', () => {
  const deck = restart(starter(),'arena')
  assert.deepEqual(deck[0],{term:'arena',meaning:'sand',streak:0})
  assert.equal(deck.length,3)
  assert.throws(() => restart(deck,'arena'), /learned/)
})
