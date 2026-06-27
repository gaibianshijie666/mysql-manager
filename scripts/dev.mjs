/**
 * 开发模式启动脚本。
 *
 * 背景：当前运行环境中存在 `ELECTRON_RUN_AS_NODE=1` 环境变量，
 * 会导致 electron.exe 以纯 Node 模式启动（不加载 Chromium、`electron.app` 为 undefined），
 * 表现为 `electron-vite dev` 启动后立即崩溃：
 *   `TypeError: Cannot read properties of undefined (reading 'whenReady')`
 *
 * 本脚本在调用 electron-vite dev 前删除该变量，让 Electron 正常以 GUI 模式启动。
 *
 * 用法：node scripts/dev.mjs  （或 npm run dev）
 */
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')

// 关键：删除让 Electron 降级为 Node 的环境变量
delete process.env.ELECTRON_RUN_AS_NODE
// 透传额外参数（如 --debug）
const extra = process.argv.slice(2)

const child = spawn(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['electron-vite', 'dev', ...extra],
  {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env },
    shell: process.platform === 'win32'
  }
)

child.on('close', (code) => process.exit(code ?? 0))
child.on('error', (err) => {
  console.error('启动失败:', err.message)
  process.exit(1)
})
