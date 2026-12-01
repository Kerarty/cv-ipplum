import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { WebSocket } from 'ws'

const target = process.argv[2] || 'print/resume-a4.html'
const out = process.argv[3] || 'shots/print-view.png'
const W = Number(process.argv[4] || 794), H = Number(process.argv[5] || 1123)
const root = resolve(process.cwd())
const port = 8500 + (process.pid % 300)
const TYPES = {'.html':'text/html; charset=utf-8','.woff2':'font/woff2','.png':'image/png','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.pdf':'application/pdf'}
const server = createServer(async (req,res)=>{
  try{ const p=decodeURIComponent(req.url.split('?')[0]); const b=await readFile(join(root,p))
    res.writeHead(200,{'content-type':TYPES[extname(p)]||'application/octet-stream','cache-control':'no-store'}); res.end(b)
  }catch(e){res.writeHead(404);res.end('x')}
})
await new Promise(r=>server.listen(port,r))
const exe=['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>existsSync(p))
const profile=join(tmpdir(),'ss-'+process.pid)
const child=spawn(exe,['--headless=new','--disable-gpu','--hide-scrollbars',`--user-data-dir=${profile}`,'--remote-debugging-port=0',`--window-size=${W},${H}`,'about:blank'],{stdio:'ignore'})
const pf=join(profile,'DevToolsActivePort')
let wsUrl=null
for(let i=0;i<150;i++){await new Promise(r=>setTimeout(r,100));try{const t=await readFile(pf,'utf8');const [p,pa]=t.trim().split('\n');wsUrl=`ws://127.0.0.1:${p}${pa}`;break}catch(e){}}
const ws=new WebSocket(wsUrl);let id=0;const pend=new Map()
ws.on('message',d=>{const m=JSON.parse(d);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}})
const call=(m,p={},s)=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p,sessionId:s}))})
await new Promise(r=>ws.on('open',r))
const {result:{targetInfos}}=await call('Target.getTargets')
const t=targetInfos.find(x=>x.type==='page')
const {result:{sessionId}}=await call('Target.attachToTarget',{targetId:t.targetId,flatten:true})
await call('Page.enable',{},sessionId)
await call('Page.navigate',{url:`http://127.0.0.1:${port}/${target}`},sessionId)
await new Promise(r=>setTimeout(r,2500))
const {result:{data}}=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false},sessionId)
await (await import('node:fs/promises')).writeFile(out, Buffer.from(data,'base64'))
console.log('PNG:', out)
try{child.kill('SIGKILL')}catch(e){}
server.close();process.exit(0)
