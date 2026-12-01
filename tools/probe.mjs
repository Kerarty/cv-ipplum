// Диагностика: выполняет выражение на странице и печатает результат.
// node tools/probe.mjs "<expression>" [width] [height]
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { WebSocket } from 'ws'

const expr = process.argv[2] || '1'
const width = Number(process.argv[3] || 1440)
const height = Number(process.argv[4] || 900)
const root = resolve(process.cwd())
const port = 8300 + (process.pid % 400)

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.pdf': 'application/pdf',
}

const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(req.url.split('?')[0])
    if (p === '/') p = '/index.html'
    const buf = await readFile(join(root, p))
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' })
    res.end(buf)
  } catch (e) { res.writeHead(404); res.end('nope') }
})
await new Promise(r => server.listen(port, r))

const exe = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(p => existsSync(p))
if (!exe) { console.error('браузер не найден'); process.exit(1) }

const profile = join(tmpdir(), 'probe-' + process.pid)
const child = spawn(exe, [
  '--headless=new', '--disable-gpu', `--user-data-dir=${profile}`,
  '--remote-debugging-port=0', `--window-size=${width},${height}`, 'about:blank',
], { stdio: 'ignore' })

const portFile = join(profile, 'DevToolsActivePort')
let wsUrl = null
for (let i = 0; i < 150; i++) {
  await new Promise(r => setTimeout(r, 100))
  try {
    const txt = await readFile(portFile, 'utf8')
    const [p, path] = txt.trim().split('\n')
    wsUrl = `ws://127.0.0.1:${p}${path}`
    break
  } catch (e) { /* ждём */ }
}
if (!wsUrl) { console.error('нет DevToolsActivePort'); process.exit(1) }

const ws = new WebSocket(wsUrl)
let id = 0
const pending = new Map()
const logs = []
ws.on('message', d => {
  const m = JSON.parse(d)
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) }
  if (m.method === 'Runtime.consoleAPICalled') {
    logs.push(m.params.args.map(a => a.value ?? a.description).join(' '))
  }
  if (m.method === 'Runtime.exceptionThrown') {
    logs.push('ИСКЛЮЧЕНИЕ: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text))
  }
})
const call = (method, params = {}, sessionId) => new Promise(res => {
  const i = ++id
  pending.set(i, res)
  ws.send(JSON.stringify({ id: i, method, params, sessionId }))
})
await new Promise(r => ws.on('open', r))

const { result: { targetInfos } } = await call('Target.getTargets')
const page = targetInfos.find(t => t.type === 'page')
const { result: { sessionId } } = await call('Target.attachToTarget', { targetId: page.targetId, flatten: true })

await call('Page.enable', {}, sessionId)
await call('Runtime.enable', {}, sessionId)
await call('Page.navigate', { url: `http://127.0.0.1:${port}/index.html` }, sessionId)
await new Promise(r => setTimeout(r, 3000))

const { result } = await call('Runtime.evaluate', {
  expression: expr, returnByValue: true, awaitPromise: true,
}, sessionId)

console.log('RESULT:', JSON.stringify(result, null, 2))
if (logs.length) console.log('\nКОНСОЛЬ:\n' + logs.join('\n'))

try { child.kill('SIGKILL') } catch (e) {}
server.close()
process.exit(0)
