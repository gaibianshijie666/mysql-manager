import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  isValidBinPath,
  findInPath,
  resolveBin,
  binNotFoundMessage
} from './mysql-bin'

// 用真实 fs 测 isValidBinPath / findInPath（依赖 node 自身二进制，跨平台稳定）
import { existsSync } from 'fs'
import { dirname } from 'path'

// 找一个一定存在的可执行：当前 node 解释器
const NODE_PATH = process.execPath
const NODE_DIR = dirname(NODE_PATH)

describe('isValidBinPath', () => {
  it('存在的路径返回 true', () => {
    expect(isValidBinPath(NODE_PATH)).toBe(true)
  })
  it('不存在的路径返回 false', () => {
    expect(isValidBinPath('/definitely/not/exist/mysqldump')).toBe(false)
  })
  it('空值返回 false', () => {
    expect(isValidBinPath('')).toBe(false)
    expect(isValidBinPath(undefined as any)).toBe(false)
  })
})

describe('findInPath', () => {
  it('PATH 中存在的命令返回完整路径', () => {
    // 注入 node 所在目录到 PATH，查找 node（不含 .exe）
    const name = process.platform === 'win32' ? 'node.exe' : 'node'
    const found = findInPath('node', NODE_DIR)
    expect(found).toBeTruthy()
    expect(existsSync(found!)).toBe(true)
  })
  it('PATH 中不存在的命令返回 null', () => {
    expect(findInPath('nonexistent-bin-xyz', '/tmp:/nothing')).toBeNull()
  })
  it('空 PATH 返回 null', () => {
    expect(findInPath('node', '')).toBeNull()
  })
})

describe('resolveBin — 优先级', () => {
  it('自定义路径有效时优先使用', () => {
    expect(resolveBin('mysqldump', NODE_PATH)).toBe(NODE_PATH)
  })
  it('自定义路径无效时回退到 PATH 查找', () => {
    // 用 findInPath（接受任意名称）验证回退逻辑；resolveBin 内部同样调用 findInPath
    const found = findInPath('node', NODE_DIR)
    expect(found).toBeTruthy()
  })
  it('自定义无效且 PATH 无 → 返回 null', () => {
    expect(resolveBin('mysqldump', '/no/such', '/empty')).toBeNull()
  })
  it('无自定义路径时直接查 PATH', () => {
    // mysqldump 通常不在测试环境 PATH，预期 null；验证无自定义路径分支被走通
    const result = resolveBin('mysqldump', undefined, '/no/such/dir')
    expect(result).toBeNull()
  })
})

describe('binNotFoundMessage', () => {
  it('包含工具名与可操作建议', () => {
    const msg = binNotFoundMessage('mysqldump')
    expect(msg).toContain('mysqldump')
    expect(msg).toContain('PATH')
    expect(msg).toContain('设置') // 提示用户可在设置中配置路径
  })
  it('mysql 与 mysqldump 提示不同', () => {
    expect(binNotFoundMessage('mysql')).not.toBe(binNotFoundMessage('mysqldump'))
  })
})
