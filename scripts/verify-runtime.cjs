/**
 * 运行时可视化验证：用 Edge/Chrome headless 通过 CDP 渲染页面，
 * 读取 getComputedStyle 验证 --color-* 变量在亮/暗主题下是否解析，
 * 并截图。使用 chrome-remote-interface（标准 CDP 客户端）。
 */
const { spawn } = require('child_process')
const http = require('http')
const fs = require('fs')
const path = require('path')
const CDP = require('chrome-remote-interface')

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const PORT = 9241
const TMP = path.join(require('os').tmpdir(), 'mm-cdp2-' + process.pid)
fs.mkdirSync(TMP, { recursive: true })

const VERIFY_HTML = process.argv[2]
const OUT_DIR = process.argv[3]

function httpGet(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url, (r) => {
        let d = ''
        r.on('data', (c) => (d += c))
        r.on('end', () => resolve(d))
      })
      .on('error', reject)
  })
}

async function run() {
  console.log('TMP:', TMP)
  const child = spawn(
    EDGE,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--no-first-run',
      '--user-data-dir=' + TMP,
      '--remote-debugging-port=' + PORT,
      'about:blank',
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
  if (!ver) {
    child.kill()
    throw new Error('CDP never came up')
  }
  console.log('CDP up:', ver.Browser)

  const client = await CDP({ port: PORT })
  const { Page, Runtime } = client
  await Page.enable()
  await Runtime.enable()

  const fileUrl =
    'file:///' + VERIFY_HTML.replace(/\\/g, '/').replace(/^\//, '')
  await Page.navigate({ url: fileUrl })
  await Page.loadEventFired()
  await new Promise((r) => setTimeout(r, 600))

  const results = { browser: ver.Browser, themes: {} }

  const varsToCheck = [
    'color-bg-1',
    'color-bg-2',
    'color-text-1',
    'color-text-2',
    'color-text-3',
    'color-primary-6',
    'color-border-1',
    'color-fill-1'
  ]

  for (const theme of ['dark', 'light']) {
    const evalRes = await Runtime.evaluate({
      expression: `(() => {
        document.documentElement.setAttribute('data-theme', '${theme}');
        document.body.setAttribute('arco-theme', '${theme}');
        const cs = getComputedStyle(document.getElementById('probe'));
        const out = {};
        ${JSON.stringify(varsToCheck)}.forEach(v => out[v] = cs.getPropertyValue('--'+v).trim());
        const btn = document.querySelector('.arco-btn-primary');
        out['__btnBg'] = btn ? getComputedStyle(btn).backgroundColor : '(no btn)';
        out['__btnExists'] = !!btn;
        const sw = document.querySelector('.arco-switch-checked');
        out['__switchBg'] = sw ? getComputedStyle(sw).backgroundColor : '(no switch)';
        return JSON.stringify(out);
      })()`,
      returnByValue: true
    })
    const vals = JSON.parse(evalRes.result.value)
    results.themes[theme] = vals
    console.log('[' + theme + ']', JSON.stringify(vals))

    const shot = await Page.captureScreenshot({ format: 'png' })
    fs.writeFileSync(
      path.join(OUT_DIR, 'verify_' + theme + '.png'),
      Buffer.from(shot.data, 'base64')
    )
    console.log('screenshot:', path.join(OUT_DIR, 'verify_' + theme + '.png'))
  }

  // 总结判定
  const pass = {}
  for (const theme of ['dark', 'light']) {
    const t = results.themes[theme]
    pass[theme] = {
      allVarsResolve: Object.entries(t)
        .filter(([k]) => !k.startsWith('__'))
        .every(([, v]) => v && v.length > 0),
      arcoBtnStyled: t.__btnExists && t.__btnBg !== 'rgba(0, 0, 0, 0)' && t.__btnBg !== 'transparent'
    }
  }
  results.pass = pass
  console.log('PASS:', JSON.stringify(pass))

  fs.writeFileSync(
    path.join(OUT_DIR, 'runtime-report.json'),
    JSON.stringify(results, null, 2)
  )
  await client.close()
  child.kill()
  process.exit(0)
}

run().catch((e) => {
  console.error('FATAL:', e.stack || e.message)
  process.exit(1)
})
