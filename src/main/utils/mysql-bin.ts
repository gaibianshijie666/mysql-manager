/**
 * MySQL 客户端工具（mysqldump / mysql）可用性探测与定位
 *
 * backup.service 依赖外部 mysqldump / mysql 命令。若用户机器未安装
 * MySQL Client，spawn 会直接抛出 ENOENT，体验很差。本模块在执行前先
 * 探测命令可用性，并支持用户通过设置自定义可执行文件路径（mysqlBinPath），
 * 探测失败时给出明确的、可操作的错误提示。
 */
import { existsSync } from 'fs'
import { join, delimiter } from 'path'
import { execFileSync } from 'child_process'
import { app } from 'electron'

export type MysqlBinName = 'mysqldump' | 'mysql'

/** Windows 下需要附带 .exe 后缀探测 */
function isWindows(): boolean {
  return process.platform === 'win32'
}

function withExeExt(name: string): string {
  return isWindows() ? `${name}.exe` : name
}

/**
 * 校验给定绝对路径是否是一个存在的可执行文件。
 * 不要求可执行位（Windows 无此概念），仅做存在性校验。
 */
export function isValidBinPath(binPath: string): boolean {
  if (!binPath) return false
  try {
    return existsSync(binPath)
  } catch {
    return false
  }
}

/**
 * 在 PATH 环境变量目录中查找指定命令。
 * 返回找到的第一个完整路径；未找到返回 null。
 *
 * 默认从 process.env.PATH 读取，可注入以便测试。
 */
export function findInPath(name: string, envPath?: string): string | null {
  const path = envPath ?? process.env.PATH ?? ''
  if (!path) return null
  const target = withExeExt(name)
  for (const dir of path.split(delimiter)) {
    if (!dir) continue
    const candidate = join(dir, target)
    try {
      if (existsSync(candidate)) return candidate
    } catch {
      // 目录不可访问，跳过
    }
  }
  return null
}

/**
 * 探测某个 MySQL 工具是否可用。
 *
 * 解析顺序：
 *   1. 用户设置的自定义路径（customPath）
 *   2. 系统 PATH 中的命令
 *
 * 返回可用路径；两者都不可用返回 null。
 */
export function resolveBin(name: MysqlBinName, customPath?: string, envPath?: string): string | null {
  // 1. 自定义路径
  if (customPath && isValidBinPath(customPath)) {
    return customPath
  }
  // 2. PATH 查找
  return findInPath(name, envPath)
}

/**
 * 实际调用 mysqldump/mysql 的 --version 验证可执行。
 * 用于用户保存自定义路径时的连通性测试。
 *
 * 抛出 execFileSync 异常表示不可用；正常返回版本字符串。
 */
export function verifyBin(binPath: string): string {
  const out = execFileSync(binPath, ['--version'], {
    encoding: 'utf-8',
    timeout: 5000,
    stdio: ['ignore', 'pipe', 'ignore']
  })
  return out.trim()
}

/**
 * 生成「命令不可用」的友好错误信息（中文，可操作）。
 */
export function binNotFoundMessage(name: MysqlBinName): string {
  return [
    `未找到 ${name} 命令，备份/恢复功能需要 MySQL 客户端工具。`,
    `请选择以下任一方式解决：`,
    `1. 安装 MySQL Client，并确保 ${name} 在系统 PATH 中；`,
    `2. 在「设置」中指定 ${name} 可执行文件的完整路径。`
  ].join('\n')
}
