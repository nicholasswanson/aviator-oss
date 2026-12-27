export default function Book({book, close}) {
  return <article>
    <h1>{book.title}</h1>
    <p>{book.summary}</p>
    <button onClick={close}>Back to results</button>
  </article>
}
