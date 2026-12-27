export function starter() {
  return [
    {term:'orilla', meaning:'shore', streak:0},
    {term:'marea', meaning:'tide', streak:1},
    {term:'arena', meaning:'sand', streak:2}
  ]
}

const normalize = value => value.trim().toLowerCase()
export const mastered = card => card.streak >= 2

export function add(deck, term, meaning) {
  if (!term.trim() || !meaning.trim()) throw Error('Enter both a word and a meaning.')
  if (deck.some(card => normalize(card.term) === normalize(term))) throw Error('This word is already in your notebook.')
  return [...deck,{term:term.trim(), meaning:meaning.trim(), streak:0}]
}

export function rate(deck, term, correct) {
  const card = deck.find(current => current.term === term)
  if (!card || mastered(card)) throw Error('Choose a word still in practice.')
  const streak = correct ? card.streak + 1 : 0
  return [...deck.filter(item => item !== card), {...card, streak}]
}

export function restart(deck, term) {
  const card = deck.find(current => current.term === term)
  if (!card || !mastered(card)) throw Error('Choose a learned word.')
  return [{...card,streak:0}, ...deck.filter(item => item !== card)]
}
