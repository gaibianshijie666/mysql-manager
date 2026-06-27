/**
 * 以编程方式运行 electron-vite 构建。
 *
 * 背景：直接调用 `electron-vite build` CLI 在本机环境下会报
 *   "An entry point is required in the electron vite main config"，
 * 这是 electron-vite 2.3.0 CLI 配置合并的一个 bug（CLI 的内联 build 对象
 * 在某些环境下会被错误地覆盖用户配置中的 rollupOptions.input）。
 * 通过直接调用库形式的 build() 可以完全规避该问题，且构建结果一致。
 *
 * 用法：node scripts/build.mjs [--watch]
 */
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { build } from 'electron-vite'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')

const watch = process.argv.includes('--watch') || process.argv.includes('-w')

try {
  await build({
    root,
    configFile: resolve(root, 'electron.vite.config.ts'),
    mode: process.env.NODE_ENV === 'production' ? 'production' : 'development',
    build: watch ? { watch: {} } : {}
  })
  console.log('\n✓ 构建完成')
} catch (err) {
  console.error('\n✗ 构建失败:')
  console.error(err?.stack || err?.message || err)
  process.exit(1)
}
