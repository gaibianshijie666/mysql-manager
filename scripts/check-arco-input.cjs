/**
 * 针对性检查：AgentCenter 设置页 Arco 输入框/选择器在暗色主题下的实际计算样式，
 * 确认是否存在"白底"问题。
 */
const { spawn } = require('child_process')
const http = require('http')
const fs = require('fs')
const path = require('path')
const CDP = require('chrome-remote-interface')

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const PORT = 9261
const HTTP_PORT = 5261
const TMP = path.join(require('os').tmpdir(), 'mm-check-' + process.pid)
fs.mkdirSync(TMP, { recursive: true })
const SERVE_DIR = process.argv[2]
const OUT = process.argv[3]

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' }

function httpGet(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (r) => { let d = ''; r.on('data', (c) => (d += c)); r.on('end', () => resolve(d)) }).on('error', reject)
  })
}

async function run() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/app-verify.html'
    fs.readFile(path.join(SERVE_DIR, p), (err, data) => {
      if (err) { res.writeHead(404); res.end('nf'); return }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); res.end(data)
    })
  })
  await new Promise((r) => server.listen(HTTP_PORT, '127.0.0.1', r))

  const child = spawn(EDGE, ['--headless=new','--disable-gpu','--no-sandbox','--no-first-run','--user-data-dir='+TMP,'--remote-debugging-port='+PORT,'about:blank'], { stdio: 'ignore' })
  let ver
  for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 300)); try { ver = JSON.parse(await httpGet('http://127.0.0.1:'+PORT+'/json/version')); break } catch (e) {} }
  if (!ver) { child.kill(); throw new Error('no cdp') }

  const client = await CDP({ port: PORT })
  const { Page, Runtime } = client
  await Page.enable(); await Runtime.enable()
  await Page.navigate({ url: 'http://127.0.0.1:' + HTTP_PORT + '/app-verify.html' })
  await Page.loadEventFired()
  await new Promise((r) => setTimeout(r, 2500))

  // 打开 AgentCenter 并切到 设置
  await Runtime.evaluate({ expression: `(()=>{const b=Array.from(document.querySelectorAll('button')).find(x=>x.getAttribute('title')==='设置');b&&b.click();return 'ok'})()`, returnByValue: true })
  await new Promise((r) => setTimeout(r, 800))
  await Runtime.evaluate({ expression: `(()=>{const i=Array.from(document.querySelectorAll('.agent-nav-item')).find(x=>x.textContent.trim().startsWith('设置'));i&&i.click();return 'ok'})()`, returnByValue: true })
  await new Promise((r) => setTimeout(r, 800))

  // 对暗色与亮色分别采样
  for (const theme of ['dark', 'light']) {
    await Runtime.evaluate({ expression: `(()=>{document.documentElement.setAttribute('data-theme','${theme}');document.body.setAttribute('arco-theme','${theme}');return 'ok'})()`, returnByValue: true })
    await new Promise((r) => setTimeout(r, 400))
    const r = await Runtime.evaluate({
      expression: `(() => {
        const inp = document.querySelector('.arco-input');
        const sel = document.querySelector('.arco-select-view');
        const sec = document.querySelector('.agent-settings-section');
        const secHead = document.querySelector('.agent-settings-section-header');
        const gather = (el) => el ? { bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color, border: getComputedStyle(el).border, borderColor: getComputedStyle(el).borderColor } : null;
        return JSON.stringify({
          input: gather(inp),
          inputParent: gather(inp ? inp.closest('.arco-input-wrapper') : null),
          select: gather(sel),
          section: gather(sec),
          sectionHeader: gather(secHead),
          bodyBg: getComputedStyle(document.body).backgroundColor
        });
      })()`,
      returnByValue: true
    })
    console.log('[' + theme + ']', r.result.value)
  }

  await client.close(); child.kill(); server.close(); process.exit(0)
}
run().catch((e) => { console.error('FATAL', e.message); process.exit(1) })
