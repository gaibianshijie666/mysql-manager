/**
 * 完整应用运行时可视化验证：
 * 1) 加载真实渲染器 bundle（含 Arco CSS + 项目代码）
 * 2) 注入 mock window.api（由 app-verify.html 提供）
 * 3) 打开 AgentCenter，逐个切换 总览/巡检/洞察/设置 子页面
 * 4) 在暗色与亮色主题下分别截图
 * 5) 测试交互：主题切换实时生效
 */
const { spawn } = require('child_process')
const http = require('http')
const fs = require('fs')
const path = require('path')
const CDP = require('chrome-remote-interface')

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const PORT = 9251
const HTTP_PORT = 5251
const TMP = path.join(require('os').tmpdir(), 'mm-app-' + process.pid)
fs.mkdirSync(TMP, { recursive: true })

const SERVE_DIR = process.argv[2] // directory containing app-verify.html + assets/
const OUT_DIR = process.argv[3]

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
}

// 简单静态文件服务器（支持 ES module 跨文件加载）
function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0])
      if (p === '/') p = '/app-verify.html'
      const fp = path.join(SERVE_DIR, p)
      fs.readFile(fp, (err, data) => {
        if (err) {
          res.writeHead(404)
          res.end('not found: ' + p)
          return
        }
        res.writeHead(200, {
          'Content-Type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream',
          'Access-Control-Allow-Origin': '*'
        })
        res.end(data)
      })
    })
    server.listen(HTTP_PORT, '127.0.0.1', () => resolve(server))
  })
}

function httpGet(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (r) => {
      let d = ''
      r.on('data', (c) => (d += c))
      r.on('end', () => resolve(d))
    }).on('error', reject)
  })
}

async function run() {
  console.log('OUT_DIR:', OUT_DIR)
  console.log('SERVE_DIR:', SERVE_DIR)
  const server = await startStaticServer()
  console.log('HTTP server on http://127.0.0.1:' + HTTP_PORT)

  const child = spawn(
    EDGE,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--no-first-run',
      '--user-data-dir=' + TMP,
      '--remote-debugging-port=' + PORT,
      'about:blank'
    ],
    { stdio: 'ignore' }
  )

  let ver
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 300))
    try {
      ver = JSON.parse(await httpGet('http://127.0.0.1:' + PORT + '/json/version'))
      break
    } catch (e) {}
  }
  if (!ver) { child.kill(); server.close(); throw new Error('CDP never came up') }
  console.log('CDP up:', ver.Browser)

  const client = await CDP({ port: PORT })
  const { Page, Runtime, Log } = client
  await Page.enable()
  await Runtime.enable()
  try { await Log.enable(); await Log.startViolationsReport({}) } catch (e) {}

  const appUrl = 'http://127.0.0.1:' + HTTP_PORT + '/app-verify.html'

  // 在导航前注册监听以捕获所有输出
  const allLogs = []
  Runtime.consoleAPICalled(({ type, args }) => {
    allLogs.push('[' + type + '] ' + args.map((a) => (a.value === undefined ? a.description || a.unserializableValue || '' : JSON.stringify(a.value))).join(' '))
  })
  Log.entryAdded(({ entry }) => {
    allLogs.push('[log:' + entry.level + '] ' + entry.text)
  })

  await Page.navigate({ url: appUrl })
  await Page.loadEventFired()
  await new Promise((r) => setTimeout(r, 3000)) // 等 React 渲染 + 模块求值

  // 收集控制台错误
  const errors = []
  Runtime.exceptionThrown(({ exceptionDetails }) => {
    errors.push(exceptionDetails.exception?.description || exceptionDetails.text)
  })
  const consoleErrors = allLogs.filter((l) => l.startsWith('[error]') || l.startsWith('[log:error]'))

  // 检查 root 是否渲染出内容
  const rootCheck = await Runtime.evaluate({
    expression: `(() => { const r=document.getElementById('root'); return JSON.stringify({hasRoot:!!r, childCount: r?r.childElementCount:0, innerLen: r?r.innerHTML.length:0}); })()`,
    returnByValue: true
  })
  console.log('root check:', rootCheck.result.value)

  // 打开 AgentCenter：点击工具栏的"设置"按钮（title="设置"）
  await Runtime.evaluate({
    expression: `(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const setBtn = btns.find(b => b.getAttribute('title') === '设置');
      if (setBtn) { setBtn.click(); return 'opened-agent-center'; }
      return 'settings-btn-not-found';
    })()`,
    returnByValue: true
  }).then((r) => console.log('open agent-center:', r.result.value))
  await new Promise((r) => setTimeout(r, 1000))

  // 定义子页面导航 + 截图
  const subPages = [
    { key: 'overview', label: '总览', navText: '总览' },
    { key: 'inspection', label: '巡检', navText: '巡检' },
    { key: 'insight', label: '洞察', navText: '洞察' },
    { key: 'settings', label: '设置', navText: '设置' }
  ]

  for (const theme of ['dark', 'light']) {
    // 设置主题（data-theme + arco-theme + localStorage）
    await Runtime.evaluate({
      expression: `(() => {
        document.documentElement.setAttribute('data-theme','${theme}');
        document.body.setAttribute('arco-theme','${theme}');
        localStorage.setItem('mm-theme','${theme}');
        return document.documentElement.getAttribute('data-theme');
      })()`,
      returnByValue: true
    })

    for (const p of subPages) {
      // 点击对应的 AgentCenter 导航项
      await Runtime.evaluate({
        expression: `(() => {
          const items = Array.from(document.querySelectorAll('.agent-nav-item'));
          const target = items.find(el => el.textContent.trim().startsWith('${p.navText}'));
          if (target) { target.click(); return 'clicked-${p.navText}'; }
          return 'nav-${p.navText}-not-found';
        })()`,
        returnByValue: true
      }).then((r) => console.log('[' + theme + '] nav ' + p.key + ':', r.result.value))
      await new Promise((r) => setTimeout(r, 700))

      const shot = await Page.captureScreenshot({ format: 'png' })
      const fname = 'agent-' + p.key + '-' + theme + '.png'
      fs.writeFileSync(path.join(OUT_DIR, fname), Buffer.from(shot.data, 'base64'))
      console.log('screenshot:', fname)
    }
  }

  // 交互测试：主题切换（点击标题栏主题按钮）并验证背景色变化
  const themeToggleTest = await Runtime.evaluate({
    expression: `(() => {
      // 切回暗色，再点主题按钮切到亮色，比较 body 背景色
      document.documentElement.setAttribute('data-theme','dark');
      document.body.setAttribute('arco-theme','dark');
      const before = getComputedStyle(document.body).backgroundColor;
      const btns = Array.from(document.querySelectorAll('.win-btn'));
      const themeBtn = btns.find(b => b.getAttribute('title') && b.getAttribute('title').indexOf('切换') === 0);
      if (themeBtn) themeBtn.click();
      const after = getComputedStyle(document.body).backgroundColor;
      return JSON.stringify({ beforeDark: before, afterToggle: after, changed: before !== after });
    })()`,
    returnByValue: true
  })
  console.log('theme toggle test:', themeToggleTest.result.value)

  // 截一张 AI 助手按钮（浮动）+ 主界面（亮色）
  await Runtime.evaluate({
    expression: `(() => { document.documentElement.setAttribute('data-theme','dark'); document.body.setAttribute('arco-theme','dark'); return 'ok'; })()`,
    returnByValue: true
  })
  await new Promise((r) => setTimeout(r, 500))
  // 打开 AI 助手面板
  await Runtime.evaluate({
    expression: `(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const aiBtn = btns.find(b => b.getAttribute('title') === 'AI 助手');
      if (aiBtn) { aiBtn.click(); return 'opened-ai'; }
      return 'ai-btn-not-found';
    })()`,
    returnByValue: true
  }).then((r) => console.log('open AI panel:', r.result.value))
  await new Promise((r) => setTimeout(r, 800))
  const aiShot = await Page.captureScreenshot({ format: 'png' })
  fs.writeFileSync(path.join(OUT_DIR, 'ai-panel-dark.png'), Buffer.from(aiShot.data, 'base64'))
  console.log('screenshot: ai-panel-dark.png')

  // 写报告
  const report = {
    browser: ver.Browser,
    runtimeErrors: errors.slice(0, 20),
    consoleErrors: consoleErrors.slice(0, 20),
    allLogs: allLogs.slice(0, 40),
    themeToggleTest: JSON.parse(themeToggleTest.result.value),
    rootRendered: JSON.parse(rootCheck.result.value)
  }
  fs.writeFileSync(path.join(OUT_DIR, 'app-runtime-report.json'), JSON.stringify(report, null, 2))
  console.log('=== REPORT ===')
  console.log(JSON.stringify(report, null, 2))

  await client.close()
  child.kill()
  server.close()
  process.exit(0)
}

run().catch((e) => {
  console.error('FATAL:', e.stack || e.message)
  process.exit(1)
})
