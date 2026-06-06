import { useState, useCallback, useEffect } from 'react'
import { useConnectionStore } from '../stores/connection-store'
import { useApi } from './use-ipc'
import type { ConnectionConfig, ConnectionTestResult } from '../../shared/types'

/**
 * 连接相关 Hook — 封装连接的 CRUD、连接/断开、测试等操作
 */
export function useConnection() {
  const { getApi } = useApi()
  const {
    connections,
    connectedIds,
    loading,
    loadConnections,
    addConnection,
    updateConnection,
    removeConnection,
    connect,
    disconnect,
    isConnected,
    getConnection,
  } = useConnectionStore()

  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null)

  // 加载连接列表
  const refreshConnections = useCallback(async () => {
    await loadConnections()
  }, [loadConnections])

  // 测试连接
  const testConnection = useCallback(async (config: ConnectionConfig): Promise<ConnectionTestResult> => {
    setTesting(true)
    setTestResult(null)
    try {
      const api = getApi()
      const result = await api.connection.test(config)
      setTestResult(result)
      return result
    } catch (err: any) {
      const result: ConnectionTestResult = { success: false, message: err.message }
      setTestResult(result)
      return result
    } finally {
      setTesting(false)
    }
  }, [getApi])

  // 保存连接
  const saveConnection = useCallback(async (config: ConnectionConfig, isUpdate = false) => {
    if (isUpdate) {
      return await updateConnection(config)
    }
    return await addConnection(config)
  }, [addConnection, updateConnection])

  // 删除连接
  const deleteConnection = useCallback(async (id: string) => {
    await removeConnection(id)
  }, [removeConnection])

  // 初始化时加载连接
  useEffect(() => {
    refreshConnections()
  }, [refreshConnections])

  return {
    connections,
    connectedIds,
    loading,
    testing,
    testResult,
    testConnection,
    saveConnection,
    deleteConnection,
    connect,
    disconnect,
    isConnected,
    getConnection,
    refreshConnections,
  }
}
