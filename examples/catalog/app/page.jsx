import { useState } from 'react'
import Book from './book'

export default function Catalog({books}) {
  const [query, setQuery] = useState('')
  const [selection, setSelection] = useState(null)
  const results = books.filter(book => book.title.toLowerCase().includes(query.toLowerCase()))
  if (selection) return <Book book={selection} close={() => setSelection(null)} />
  return <main>
    <input aria-label="Search titles" value={query} onChange={event => setQuery(event.target.value)} />
    {results.map(book => <button key={book.id} onClick={() => setSelection(book)}>{book.title}</button>)}
  </main>
}
