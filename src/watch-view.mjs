import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'

// Serve only the completed map and hash-named images. Never expose a source
// checkout, arbitrary paths, cookies, browser storage or the report directory.
export async function watchView(out,port=0){
  if(!Number.isInteger(port)||port<0||port>65535)throw Error('Invalid port')
  let head=''
  const server=createServer((req,res)=>{
    const send=(code,mime,bytes)=>{
      res.writeHead(code,{'Content-Type':mime,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'})
      res.end(bytes)
    }
    if(req.method!=='GET'||req.headers.host!=='127.0.0.1:'+server.address().port)return send(403,'text/plain','Local requests only')
    const path=req.url.split('?')[0]
    try{
      if(path==='/revision')return send(200,'text/plain',head)
      if(/^\/screens\/[a-f0-9]{64}\.png$/.test(path))return send(200,'image/png',readFileSync(join(out,path)))
      if(path==='/'||path==='/index.html'){
        const html=readFileSync(join(out,'index.html'),'utf8')
        // Keep a historical selection pinned. A new head should never take
        // over an open editor or reset the camera while someone is typing.
        const update='<script>setInterval(async()=>{try{'+
          'if(document.hidden||document.querySelector("dialog[open],input:focus,textarea:focus,select:focus,[contenteditable=true]:focus"))return;'+
          'const r=await fetch("/revision",{cache:"no-store"}),next=await r.text(),u=new URL(location.href);'+
          'if(!r.ok||!/^[a-f0-9]{40}$/.test(next)||next==="'+head+'")return;'+
          'if(u.searchParams.get("rev")==="'+head+'"){u.searchParams.delete("rev");u.searchParams.delete("at")}location.replace(u.href)'+
          '}catch{}},2500)</script>'
        return send(200,'text/html; charset=utf-8',html.replace('</body>',()=>update+'</body>'))
      }
    }catch{}
    send(404,'text/plain','Unavailable')
  })
  await new Promise((ok,no)=>server.once('error',no).listen(port,'127.0.0.1',ok))
  return {url:'http://127.0.0.1:'+server.address().port+'/',update(value){
    if(!/^[a-f0-9]{40}$/.test(value))throw Error('Invalid revision')
    head=value
  },close:()=>server.close()}
}
