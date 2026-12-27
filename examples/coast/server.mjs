import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'

const files = new Set(['index.html','round.html','shelf.html','notebook.js','style.css','deck.mjs'])
const types = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript'}
const port = Number(process.env.PORT || 4176)
createServer(async (req,res) => {
  const path = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html'
  if (!files.has(path)) return res.writeHead(404).end()
  try {
    const contents = await readFile(new URL(path, import.meta.url))
    res.writeHead(200, {'Content-Type':types[extname(path)] + '; charset=utf-8'}).end(contents)
  } catch { res.writeHead(500).end() }
}).listen(port,'127.0.0.1',() => console.log('Coast at http://127.0.0.1:' + port))
