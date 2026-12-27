import {starter, mastered, add, rate, restart} from './deck.mjs'
const key = 'coast.deck'
const read = () => JSON.parse(localStorage.getItem(key) || 'null') ?? starter()
const find = selector => document.querySelector(selector)
const deck = read()
function save(change, page) {
  try {
    localStorage.setItem(key,JSON.stringify(change(read())))
    location.assign(page)
  } catch (error) {find('[role=alert]').textContent = error.message}
}
function entry(parent, tag, value) {
  const item = document.createElement(tag)
  item.textContent = value
  parent.append(item)
  return item
}
if (find('#new')) {
  find('#new').onsubmit = event => {
    event.preventDefault()
    save(cards => add(cards, find('#term').value, find('#meaning').value), 'index.html')
  }
  for (const card of deck) entry(find('ul'),'li',card.term + ' · ' + card.meaning)
}
if (find('#round')) {
  const card = deck.find(word => !mastered(word))
  if (!card) {
    find('#round').textContent = 'All caught up. Add another word or revisit an old favorite.'
  } else {
    find('#prompt').textContent = card.term
    find('#answer').textContent = card.meaning
    find('#flip').onclick = () => {
      find('#flip').hidden = true
      find('#choice').hidden = false
    }
    find('#again').onclick = () => save(cards => rate(cards,card.term,false),'round.html')
    find('#got').onclick = () => save(cards => rate(cards,card.term,true),'round.html')
  }
}
if (find('#shelf')) {
  const learned = deck.filter(mastered)
  if (!learned.length) find('#shelf').textContent = 'No words learned yet.'
  for (const card of learned) {
    const row = entry(find('#shelf'),'article',card.term + ' · ' + card.meaning + ' ')
    entry(row,'button','Practice again').onclick = () => save(cards => restart(cards,card.term),'round.html')
  }
}
