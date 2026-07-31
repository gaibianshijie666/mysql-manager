import { describe, it, expect, vi, beforeEach } from 'vitest'
import { EventEmitter } from 'events'
import * as fs from 'fs'

// 工厂：fake spawn 返回的可控 proc
const spawnMock = vi.fn()
vi.mock('child_process', () => ({ spawn: (...a: any[]) => spawnMock(...a) }))

// mock fs 的流创建函数（避免真实打开文件）
const fakeStream = () => {
  const s = new EventEmitter() as any
  s.pipe = vi.fn(() => s)
  s.write = vi.fn()
  s.end = vi.fn()
  return s
}
vi.mock('fs', async () => {
  const actual = await vi.importActual<typeof import('fs')>('fs')
  return {
    ...actual,
    createWriteStream: vi.fn(() => fakeStream()),
    createReadStream: vi.fn(() => fakeStream()),
    existsSync: vi.fn(() => true),
    statSync: vi.fn(() => ({ size: 1024 }))
  }
})

// mock mysql-bin：默认 resolveBin 返回有效路径，按用例覆盖
vi.mock('../utils/mysql-bin', () => ({
  resolveBin: vi.fn(() => '/usr/bin/mysqldump'),
  binNotFoundMessage: (n: string) => `BIN_NOT_FOUND:${n}`
}))

// mock electron：避免依赖真实窗口
vi.mock('electron', () => ({
  BrowserWindow: { getAllWindows: () => [] }
}))

import { backupService } from './backup.service'
import { resolveBin, binNotFoundMessage } from '../utils/mysql-bin'

const resolveBinMock = vi.mocked(resolveBin)

/** 构造一个 fake 子进程 */
function makeFakeProc() {
  const proc = new EventEmitter() as any
  proc.stdout = { pipe: vi.fn(() => proc.stdout) }
  proc.stderr = new EventEmitter() as any
  proc.stdin = { pipe: vi.fn(() => proc.stdin) }
  return proc
}

const sampleBackupConfig: any = {
  connectionConfig: { host: 'h', port: 3306, username: 'u', password: 'p' },
  databases: ['test'],
  outputPath: '/tmp/out.sql'
}
const sampleRestoreConfig: any = {
  connectionConfig: { host: 'h', port: 3306, username: 'u', password: 'p' },
  filePath: '/tmp/in.sql'
}

describe('backup.service — 命令可用性探测兜底', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    spawnMock.mockReset()
  })

  it('mysqldump 不可用时 backup 抛友好错误（不 spawn）', async () => {
    resolveBinMock.mockReturnValue(null)
    await expect(backupService.backup(sampleBackupConfig)).rejects.toThrow(
      binNotFoundMessage('mysqldump')
    )
    expect(spawnMock).not.toHaveBeenCalled()
  })

  it('mysql 不可用时 restore 抛友好错误', async () => {
    resolveBinMock.mockReturnValue(null)
    await expect(backupService.restore(sampleRestoreConfig)).rejects.toThrow(
      binNotFoundMessage('mysql')
    )
    expect(spawnMock).not.toHaveBeenCalled()
  })

  it('命令可用时 spawn 以解析出的路径调用', async () => {
    resolveBinMock.mockReturnValue('/usr/bin/mysqldump')
    const fakeProc = makeFakeProc()
    spawnMock.mockReturnValue(fakeProc)
    // 立即触发成功结束
    queueMicrotask(() => fakeProc.emit('close', 0))

    await backupService.backup(sampleBackupConfig)
    // spawn 第一个参数应是解析出的路径（而非写死的 'mysqldump'）
    expect(spawnMock).toHaveBeenCalled()
    expect(spawnMock.mock.calls[0][0]).toBe('/usr/bin/mysqldump')
  })

  it('自定义 binPath 透传给 resolveBin', async () => {
    resolveBinMock.mockReturnValue('/custom/mysqldump')
    const fakeProc = makeFakeProc()
    spawnMock.mockReturnValue(fakeProc)
    queueMicrotask(() => fakeProc.emit('close', 0))

    await backupService.backup(sampleBackupConfig, { binPath: '/custom/mysqldump' })
    expect(resolveBinMock).toHaveBeenCalledWith('mysqldump', '/custom/mysqldump')
  })

  it('探测失败时发送 error 进度事件', async () => {
    resolveBinMock.mockReturnValue(null)
    const sendSpy = vi.spyOn(backupService as any, 'sendProgress').mockImplementation(() => {})
    try {
      await expect(backupService.backup(sampleBackupConfig)).rejects.toThrow()
      expect(sendSpy).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'error' })
      )
    } finally {
      sendSpy.mockRestore()
    }
  })
})
