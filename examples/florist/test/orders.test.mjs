import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { openingStock } from '../src/stock.mjs'
import { deliverBouquet, collectBucket } from '../src/orders.mjs'

const bouquet = { recipient: 'Jo', address: '4 Main Way', flower: 'Peonies', count: '7' }
const bucket = { shop: 'Little Leaf', time: '10:45', flower: 'Peonies', count: '6' }

let stock
beforeEach(() => { stock = openingStock() })

test('a courier slip gives the recipient, destination and order', () => {
  assert.equal(deliverBouquet(stock, bouquet), 'Courier slip • Jo • 4 Main Way • Peonies × 7')
  assert.equal(stock.get('Peonies'), 5)
})

test('the counter can identify a bucket by shop and pickup time', () => {
  assert.equal(collectBucket(stock, bucket), 'Collection ticket • Little Leaf at 10:45 • Peonies × 6')
  assert.equal(stock.get('Peonies'), 6)
})

test('a delivery can leave too few stems for a pickup', () => {
  deliverBouquet(stock, bouquet)
  assert.throws(() => collectBucket(stock, bucket), /Only 5/)
  assert.equal(stock.get('Peonies'), 5)
})

test('a pickup also reduces the supply for delivery', () => {
  collectBucket(stock, bucket)
  assert.throws(() => deliverBouquet(stock, bouquet), /Only 6/)
  assert.equal(stock.get('Peonies'), 6)
})

test('an order can use the last available stem', () => {
  deliverBouquet(stock, { ...bouquet, count: '12' })
  assert.equal(stock.get('Peonies'), 0)
})

test('incomplete orders leave the bins alone', () => {
  assert.throws(() => deliverBouquet(stock, { ...bouquet, address: ' ' }))
  assert.throws(() => collectBucket(stock, { ...bucket, count: '1.5' }))
  assert.throws(() => collectBucket(stock, { ...bucket, shop: ' ' }))
  assert.deepEqual(stock, openingStock())
})

test('a missing or impossible pickup time stops the order before stock is spent', () => {
  for (const time of [undefined, '', '24:00', '10:64']) {
    assert.throws(() => collectBucket(stock, { ...bucket, time }), /pickup time/)
  }
  assert.deepEqual(stock, openingStock())
})
