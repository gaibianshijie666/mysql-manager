import React, { useEffect } from 'react'
import MainLayout from './layouts/MainLayout'
import { useUIStore } from './stores/ui-store'

const App: React.FC = () => {
  const { setTheme } = useUIStore()

  useEffect(() => {
    // 设置默认主题
    const api = (window as any).api
    const applyTheme = (theme: string) => {
      document.documentElement.setAttribute('data-theme', theme)
      document.body.setAttribute('arco-theme', theme)
    }
    if (api?.settings) {
      api.settings.get('theme').then((theme: string) => {
        if (theme === 'light' || theme === 'dark') {
          setTheme(theme)
        } else {
          applyTheme('dark')
        }
      }).catch(() => {
        applyTheme('dark')
      })
    } else {
      applyTheme('dark')
    }
  }, [])

  return <MainLayout />
}

export default App
