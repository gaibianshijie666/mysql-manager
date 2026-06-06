import React, { useEffect } from 'react'
import MainLayout from './layouts/MainLayout'
import { useUIStore } from './stores/ui-store'

const App: React.FC = () => {
  const { setTheme } = useUIStore()

  useEffect(() => {
    // 设置默认主题
    const api = (window as any).api
    if (api?.settings) {
      api.settings.get('theme').then((theme: string) => {
        if (theme === 'light' || theme === 'dark') {
          setTheme(theme)
        } else {
          document.documentElement.setAttribute('data-theme', 'dark')
        }
      }).catch(() => {
        document.documentElement.setAttribute('data-theme', 'dark')
      })
    } else {
      document.documentElement.setAttribute('data-theme', 'dark')
    }
  }, [])

  return <MainLayout />
}

export default App
