export function openingStock() {
  return new Map([['Tulips', 24], ['Peonies', 12], ['Irises', 18]])
}

export function takeStems(stock, { flower, count }) {
  const available = stock.get(flower)
  if (available === undefined) throw new Error('Choose a flower.')
  const quantity = Number(count)
  if (!Number.isInteger(quantity) || quantity < 1) throw new Error('Choose a whole number of stems.')
  if (quantity > available) throw new Error(`Only ${available} stems remain.`)
  stock.set(flower, available - quantity)
  return `${flower} × ${quantity}`
}
