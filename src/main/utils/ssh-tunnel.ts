import { Client, ConnectConfig } from 'ssh2'
import * as net from 'net'
import logger from './logger'

interface SshTunnelOptions {
  host: string
  port: number
  username: string
  password?: string
  privateKey?: string
  passphrase?: string
  targetHost: string
  targetPort: number
}

interface ActiveTunnel {
  connectionId: string
  sshClient: Client
  localServer: net.Server
  localPort: number
}

// 管理所有活跃的 SSH 隧道
const activeTunnels: Map<string, ActiveTunnel> = new Map()

/**
 * 创建 SSH 隧道，通过本地 Server 端口转发到远程 MySQL
 * @returns 本地转发端口号
 */
export function createSshTunnel(connectionId: string, options: SshTunnelOptions): Promise<number> {
  return new Promise((resolve, reject) => {
    // 如果已有隧道，先关闭
    if (activeTunnels.has(connectionId)) {
      closeSshTunnel(connectionId)
    }

    const sshClient = new Client()
    const sshConfig: ConnectConfig = {
      host: options.host,
      port: options.port,
      username: options.username,
      readyTimeout: 15000,
    }

    if (options.password) {
      sshConfig.password = options.password
    } else if (options.privateKey) {
      sshConfig.privateKey = Buffer.isBuffer(options.privateKey)
        ? options.privateKey
        : options.privateKey
      if (options.passphrase) {
        sshConfig.passphrase = options.passphrase
      }
    }

    sshClient.on('ready', () => {
      logger.info(`SSH tunnel connected: ${options.host}:${options.port}`)

      // 创建本地 TCP Server 做端口转发
      const localServer = net.createServer((socket) => {
        sshClient.forwardOut(
          socket.remoteAddress || '127.0.0.1',
          socket.remotePort || 0,
          options.targetHost,
          options.targetPort,
          (err: Error | undefined, stream: NodeJS.ReadWriteStream) => {
            if (err) {
              socket.destroy()
              logger.error('SSH forwardOut error:', err.message)
              return
            }
            socket.pipe(stream as NodeJS.WritableStream)
            ;(stream as NodeJS.ReadableStream).pipe(socket)
            socket.on('error', () => { try { (stream as any).destroy() } catch {} })
            ;(stream as NodeJS.WritableStream).on('error', () => socket.destroy())
          }
        )
      })

      localServer.listen(0, '127.0.0.1', () => {
        const addr = localServer.address()
        const localPort = typeof addr === 'object' && addr ? addr.port : 0

        if (!localPort) {
          reject(new Error('无法获取本地转发端口'))
          localServer.close()
          sshClient.end()
          return
        }

        activeTunnels.set(connectionId, {
          connectionId,
          sshClient,
          localServer,
          localPort,
        })

        logger.info(`SSH tunnel established: 127.0.0.1:${localPort} -> ${options.targetHost}:${options.targetPort} via ${options.host}`)
        resolve(localPort)
      })

      localServer.on('error', (err: Error) => {
        logger.error('Local server error:', err.message)
        reject(new Error(`本地端口转发失败: ${err.message}`))
      })
    })

    sshClient.on('error', (err: Error) => {
      logger.error(`SSH tunnel error for ${connectionId}:`, err.message)
      reject(new Error(`SSH 连接失败: ${err.message}`))
      activeTunnels.delete(connectionId)
    })

    sshClient.on('close', () => {
      logger.info(`SSH tunnel closed: ${connectionId}`)
      activeTunnels.delete(connectionId)
    })

    logger.info(`Connecting SSH tunnel: ${options.host}:${options.port} as ${options.username}`)
    sshClient.connect(sshConfig)
  })
}

/**
 * 关闭指定连接的 SSH 隧道
 */
export function closeSshTunnel(connectionId: string): void {
  const tunnel = activeTunnels.get(connectionId)
  if (tunnel) {
    tunnel.localServer.close()
    tunnel.sshClient.end()
    activeTunnels.delete(connectionId)
    logger.info(`SSH tunnel closed for connection: ${connectionId}`)
  }
}

/**
 * 获取指定连接的本地转发端口
 */
export function getTunnelLocalPort(connectionId: string): number | undefined {
  return activeTunnels.get(connectionId)?.localPort
}

/**
 * 检查指定连接是否有活跃的 SSH 隧道
 */
export function isTunnelActive(connectionId: string): boolean {
  return activeTunnels.has(connectionId)
}

/**
 * 关闭所有 SSH 隧道
 */
export function closeAllTunnels(): void {
  for (const [id, tunnel] of activeTunnels) {
    try {
      tunnel.localServer.close()
      tunnel.sshClient.end()
      logger.info(`SSH tunnel closed on cleanup: ${id}`)
    } catch (err) {
      logger.error(`Error closing SSH tunnel ${id}:`, err)
    }
  }
  activeTunnels.clear()
}
