#!/usr/bin/env node
/**
 * 流式 tool_call 累积验证 — 复刻修复后的 llm.service.ts chatStream 解析逻辑，
 * 用真实 DeepSeek 流式 API 确认：分片到达的 tool_call 参数能被正确累积拼回。
 *
 *   bash: DEEPSEEK_API_KEY=sk-xxx node scripts/test-streaming.mjs
 */
const API_BASE = 'https://api.deepseek.com/v1/chat/completions'
const MODEL = 'deepseek-chat'
const apiKey = process.env.DEEPSEEK_API_KEY
if (!apiKey) { console.error('缺少 DEEPSEEK_API_KEY'); process.exit(1) }

const TOOLS = [
  { type: 'function', function: { name: 'execute_sql', description: '执行只读 SQL。', parameters: { type: 'object', properties: { sql: { type: 'string' }, purpose: { type: 'string' } }, required: ['sql', 'purpose'] } } },
  { type: 'function', function: { name: 'get_schema', description: '获取表结构。', parameters: { type: 'object', properties: { table_name: { type: 'string' } } } } }
]

async function main() {
  console.log('=== 流式 tool_call 累积测试 ===\n')
  const res = await fetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: 'system', content: '你是数据库助手，当前数据库有 users(id,name,email,age)、orders(id,user_id,amount) 表。查数据用 execute_sql。' },
        { role: 'user', content: '查询 users 表里年龄大于 18 岁的用户数量' }
      ],
      tools: TOOLS,
      tool_choice: 'auto',
      max_tokens: 256,
      temperature: 0,
      stream: true,
      stream_options: { include_usage: true }
    })
  })
  if (!res.ok) { console.error('HTTP', res.status, await res.text()); process.exit(1) }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  // ===== 复刻修复后的累积逻辑 =====
  const acc = new Map()
  let contentFragments = 0
  let argFragments = 0
  let firstDeltaSeen = null

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''
    for (const line of lines) {
      const t = line.trim()
      if (!t || t === 'data: [DONE]') continue
      if (!t.startsWith('data: ')) continue
      let data
      try { data = JSON.parse(t.slice(6)) } catch { continue }
      const delta = data.choices?.[0]?.delta
      if (!firstDeltaSeen && delta) firstDeltaSeen = delta
      if (delta?.content) contentFragments++
      if (delta?.tool_calls) {
        for (const tc of delta.tool_calls) {
          const idx = typeof tc.index === 'number' ? tc.index : acc.size
          const ex = acc.get(idx)
          if (ex) {
            ex.arguments += tc.function?.arguments || ''
            if (tc.id) ex.id = tc.id
            if (tc.function?.name) ex.name = tc.function.name
            argFragments++
          } else {
            acc.set(idx, { id: tc.id || '', name: tc.function?.name || '', arguments: tc.function?.arguments || '' })
            argFragments++
          }
        }
      }
    }
  }

  console.log(`content 片段数: ${contentFragments}`)
  console.log(`tool_call 参数片段数: ${argFragments}  ← 若 >1，说明确实分片到达\n`)
  console.log(`累积得到 ${acc.size} 个完整 tool_call:`)
  let allValid = true
  for (const idx of [...acc.keys()].sort((a, b) => a - b)) {
    const tc = acc.get(idx)
    console.log(`  [${idx}] id=${tc.id || '(空)'}  name=${tc.name}`)
    console.log(`       arguments="${tc.arguments}"`)
    let parsed = null
    try { parsed = JSON.parse(tc.arguments || '{}') } catch (e) { allValid = false; console.log(`       ✗ arguments 不是合法 JSON: ${e.message}`); continue }
    if (tc.name === 'execute_sql') {
      const hasSql = typeof parsed.sql === 'string' && parsed.sql.length > 0
      const hasPurpose = typeof parsed.purpose === 'string' && parsed.purpose.length > 0
      console.log(`       sql=${hasSql ? '✓' : '✗'}  purpose=${hasPurpose ? '✓' : '✗'}`)
      if (!hasSql || !hasPurpose) allValid = false
    }
  }
  console.log(`\n=== ${allValid ? '✓ 通过：流式参数累积正确，修复有效' : '✗ 失败：参数仍丢失'} ===`)
  process.exit(allValid ? 0 : 1)
}
main().catch((e) => { console.error(e); process.exit(1) })
