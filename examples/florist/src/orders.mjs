import { takeStems } from './stock.mjs'

export function deliverBouquet(stock, order) {
  const recipient = order.recipient?.trim()
  const address = order.address?.trim()
  if (!recipient || !address) throw new Error('Add the recipient and delivery address.')
  const stems = takeStems(stock, order)
  return `Courier slip • ${recipient} • ${address} • ${stems}`
}

export function collectBucket(stock, order) {
  const shop = order.shop?.trim()
  if (!shop) throw new Error('Enter the collecting shop.')
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(order.time)) throw new Error('Choose a pickup time.')
  const stems = takeStems(stock, order)
  return `Collection ticket • ${shop} at ${order.time} • ${stems}`
}
