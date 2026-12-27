import { openingStock } from './stock.mjs'
import { deliverBouquet, collectBucket } from './orders.mjs'

const stock = openingStock()
const displayStock = () => {
  document.querySelector('#stock').textContent = 'Stems on hand · ' +
    Array.from(stock, ([flower, count]) => flower + ' ' + count).join(' · ')
}

function setup(id, issue) {
  const form = document.querySelector(id)
  const selection = document.querySelector('#selection').content.cloneNode(true)
  for (const flower of stock.keys()) selection.querySelector('select').add(new Option(flower, flower))
  form.querySelector('button').before(selection)
  const alert = form.querySelector('[role=alert]')
  form.addEventListener('submit', event => {
    event.preventDefault()
    alert.textContent = ''
    try {
      const ticket = document.createElement('li')
      ticket.textContent = issue(stock, Object.fromEntries(new FormData(form)))
      document.querySelector('#tickets').prepend(ticket)
      displayStock()
      form.reset()
    } catch (error) {
      alert.textContent = error.message
    }
  })
}

setup('#delivery', deliverBouquet)
setup('#pickup', collectBucket)
displayStock()
