import { useCallback, useRef, useEffect } from 'react'

/**
 * IPC 调用封装 Hook — 提供类型安全的 IPC 调用、loading/error 状态管理
 */
export function useIpc<T = unknown>(
  channel: string,
  options?: {
    onSuccess?: (data: T) => void
    onError?: (err: Error) => void
  }
) {
  const [loading, setLoading] = [useRef(false).current, (v: boolean) => { useRef(false).current = v }]
  const mountedRef = useRef(true)

  useEffect(() => {
    return () => { mountedRef.current = false }
  }, [])

  const invoke = useCallback(
    async (...args: unknown[]): Promise<T | null> => {
      const api = (window as any).api
      if (!api) {
        options?.onError?.(new Error('API not available'))
        return null
      }

      setLoading(true)
      try {
        // Navigate the API object by channel path
        const parts = channel.split(':')
        const section = api[parts[0]]
        const method = section?.[parts[1]]
        if (typeof method !== 'function') {
          throw new Error(`Unknown IPC channel: ${channel}`)
        }

        const result = await method(...args)
        if (mountedRef.current) {
          options?.onSuccess?.(result)
        }
        return result as T
      } catch (err: any) {
        if (mountedRef.current) {
          options?.onError?.(err instanceof Error ? err : new Error(err.message || String(err)))
        }
        return null
      } finally {
        if (mountedRef.current) {
          setLoading(false)
        }
      }
    },
    [channel, options]
  )

  return { invoke, isLoading: () => useRef(false).current }
}

/**
 * 通用的 IPC invoke 封装，简化直接调用
 */
export function useApi() {
  const getApi = useCallback(() => {
    const api = (window as any).api
    if (!api) throw new Error('window.api not available')
    return api
  }, [])

  return { getApi }
}
