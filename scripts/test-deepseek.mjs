#!/usr/bin/env node
/**
 * DeepSeek 集成 + Agent 配置测试脚本（独立运行，不依赖 Electron）。
 *
 * 用法（key 仅通过环境变量传入，避免落入命令历史/日志）:
 *   bash: DEEPSEEK_API_KEY=sk-xxx node scripts/test-deepseek.mjs
 *   pwsh: $env:DEEPSEEK_API_KEY='sk-xxx'; node scripts/test-deepseek.mjs
 *
 * 三件事:
 *   1. 验证 API Key + 连通性（最小 chat completion）
 *   2. 验证工具调用格式（发送 Agent 的 tool 定义，确认模型能返回 tool_call）
 *   3. 配置应用：把加密后的 key 写入本地存储 agent_settings，并回读校验
 */

import { randomBytes, createCipheriv, createDecipheriv } from 'crypto'
import { join } from 'path'
import { existsSync, readFileSync, writeFileSync } from 'fs'

const API_BASE = 'https://api.deepseek.com/v1/chat/completions'
const MODEL = 'deepseek-chat'
const apiKey = process.env.DEEPSEEK_API_KEY

if (!apiKey) {
  console.error('✗ 缺少 DEEPSEEK_API_KEY 环境变量。')
  console.error('  bash: DEEPSEEK_API_KEY=sk-xxx node scripts/test-deepseek.mjs')
  process.exit(1)
}

/* ---- 复刻 src/main/utils/crypto.ts（密钥从 USERNAME 派生，须与运行时一致） ---- */
const ALGORITHM = 'aes-256-gcm'
function getEncryptionKey() {
  const machineId = process.env.USERNAME || process.env.USER || 'mysql-manager'
  const key = Buffer.alloc(32)
  key.write(machineId.padEnd(32, '-').substring(0, 32))
  return key
}
function encrypt(plaintext) {
  const key = getEncryptionKey()
  const iv = randomBytes(16)
  const cipher = createCipheriv(ALGORITHM, key, iv)
  let enc = cipher.update(plaintext, 'utf8', 'hex')
  enc += cipher.final('hex')
  const tag = cipher.getAuthTag()
  return iv.toString('hex') + ':' + tag.toString('hex') + ':' + enc
}
function decrypt(ciphertext) {
  const key = getEncryptionKey()
  const [ivHex, tagHex, enc] = ciphertext.split(':')
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'))
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'))
  let dec = decipher.update(enc, 'hex', 'utf8')
  dec += decipher.final('utf8')
  return dec
}

/* ---- Agent 工具定义（复刻 src/main/services/agent/prompts/tools.ts） ---- */
const TOOLS = [
  { type: 'function', function: { name: 'execute_sql', description: '执行 SQL 语句并返回结果。仅用于 SELECT/SHOW/EXPLAIN/DESCRIBE 等只读操作。', parameters: { type: 'object', properties: { sql: { type: 'string' }, purpose: { type: 'string' } }, required: ['sql', 'purpose'] } } },
  { type: 'function', function: { name: 'generate_write_sql', description: '生成需要用户确认的写操作 SQL（INSERT/UPDATE/DELETE/ALTER/DROP 等）。', parameters: { type: 'object', properties: { sql: { type: 'string' }, explanation: { type: 'string' }, estimated_rows: { type: 'number' } }, required: ['sql', 'explanation'] } } },
  { type: 'function', function: { name: 'get_schema', description: '获取当前数据库的表结构信息。', parameters: { type: 'object', properties: { table_name: { type: 'string', description: '指定表名。不传则获取所有表概要。' } } } } },
  { type: 'function', function: { name: 'analyze_query_plan', description: '分析 SQL 的执行计划（EXPLAIN）。', parameters: { type: 'object', properties: { sql: { type: 'string' } }, required: ['sql'] } } },
  { type: 'function', function: { name: 'run_inspection', description: '对当前数据库执行健康巡检。', parameters: { type: 'object', properties: { categories: { type: 'array', items: { type: 'string' } } } } } },
  { type: 'function', function: { name: 'analyze_table_data', description: '分析指定表的数据分布、质量、异常和趋势。', parameters: { type: 'object', properties: { table_name: { type: 'string' } }, required: ['table_name'] } } }
]

async function callDeepSeek(body) {
  const res = await fetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(body)
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`HTTP ${res.status}: ${text}`)
  }
  return res.json()
}

async function main() {
  console.log('=== DeepSeek 集成 + Agent 配置测试 ===\n')

  /* ---- [1/3] Key 有效性 ---- */
  console.log('[1/3] 验证 API Key 有效性...')
  const t1 = Date.now()
  try {
    const data = await callDeepSeek({
      model: MODEL,
      messages: [{ role: 'user', content: '回复两个字：收到' }],
      max_tokens: 20,
      temperature: 0
    })
    const reply = (data.choices?.[0]?.message?.content || '(空)').trim()
    console.log(`  ✓ Key 有效。模型回复: "${reply}"  (${Date.now() - t1}ms)`)
  } catch (e) {
    console.error(`  ✗ 失败: ${e.message}`)
    process.exit(1)
  }

  /* ---- [2/3] 工具调用格式 ---- */
  console.log('\n[2/3] 验证工具调用（tool calling）格式...')
  const t2 = Date.now()
  try {
    const data = await callDeepSeek({
      model: MODEL,
      messages: [
        { role: 'system', content: '你是数据库助手。当前数据库有 users、orders、products 表。需要查数据时用 execute_sql 工具。' },
        { role: 'user', content: '帮我查一下 users 表里有多少条数据' }
      ],
      tools: TOOLS,
      tool_choice: 'auto',
      max_tokens: 256,
      temperature: 0
    })
    const msg = data.choices?.[0]?.message
    const tcs = msg?.tool_calls || []
    const finish = data.choices?.[0]?.finish_reason
    if (tcs.length > 0) {
      console.log(`  ✓ 模型返回 ${tcs.length} 个 tool_call (finish=${finish}, ${Date.now() - t2}ms):`)
      for (const tc of tcs) {
        console.log(`     → ${tc.function.name}(${tc.function.arguments})`)
      }
    } else {
      console.log(`  △ 模型未返回 tool_call，直接回复: "${(msg?.content || '').trim()}"`)
      console.log('    （非硬性失败，但 Agent 工具链将无法触发）')
    }
  } catch (e) {
    console.error(`  ✗ 失败: ${e.message}`)
  }

  /* ---- [3/3] 配置本地存储 ---- */
  console.log('\n[3/3] 配置应用 agent_settings（加密写入本地存储）...')
  const base = process.env.APPDATA || join(process.env.HOME || process.env.USERPROFILE || '.', 'AppData', 'Roaming')
  const storePath = join(base, 'mysql-manager', 'mysql-manager-store.json')
  console.log(`  存储路径: ${storePath}`)
  if (!existsSync(storePath)) {
    console.error('  ✗ 存储文件不存在，请先启动一次应用完成初始化。')
    process.exit(1)
  }

  const store = JSON.parse(readFileSync(storePath, 'utf-8'))
  store.settings = store.settings || {}

  const encKey = encrypt(apiKey)
  // 加解密回读校验，确认派生密钥与应用运行时一致
  if (decrypt(encKey) !== apiKey) {
    console.error('  ✗ 加密/解密回读不一致，中止写入（USERNAME 派生可能与应用运行时不一致）。')
    process.exit(1)
  }

  store.settings.agent_settings = JSON.stringify({
    apiKey: encKey,
    model: MODEL,
    autoInspect: false,
    inspectInterval: 'weekly',
    confirmLevels: ['write', 'ddl', 'dangerous'],
    maxIterations: 10,
    temperature: 0.1
  })
  writeFileSync(storePath, JSON.stringify(store, null, 2), 'utf-8')

  // 回读验证
  const reread = JSON.parse(readFileSync(storePath, 'utf-8'))
  const saved = JSON.parse(reread.settings.agent_settings)
  const ok = decrypt(saved.apiKey) === apiKey
  console.log(`  ${ok ? '✓' : '✗'} 已写入 agent_settings，回读解密${ok ? '成功' : '失败'}。`)
  console.log(`     model=${saved.model}  maxIterations=${saved.maxIterations}  confirmLevels=[${saved.confirmLevels.join(',')}]`)

  console.log('\n=== 完成 ===')
  console.log(ok ? '✓ 配置成功，可在应用中打开 AI 助手对话测试。' : '✗ 配置异常，请检查加密密钥派生。')
}

main().catch((e) => {
  console.error('未捕获错误:', e)
  process.exit(1)
})
