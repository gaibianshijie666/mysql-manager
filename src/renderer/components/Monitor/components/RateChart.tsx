import React, { useMemo } from 'react'
import ReactEChartsCore from 'echarts-for-react/lib/core'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { RatePoint } from '../hooks/useMonitorData'

echarts.use([LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer])

export const RateChart: React.FC<{ history: RatePoint[]; isDark: boolean }> = ({ history, isDark }) => {
  const option = useMemo(() => {
    const axisLine = isDark ? '#3D3D3F' : '#E5E6EB'
    const textColor = '#86909C'
    const times = history.map(d => {
      const t = new Date(d.time)
      return `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}:${String(t.getSeconds()).padStart(2, '0')}`
    })
    return {
      tooltip: { trigger: 'axis', backgroundColor: isDark ? '#232326' : '#fff', borderColor: axisLine, textStyle: { color: isDark ? '#F5F5F5' : '#1D2129', fontSize: 11 } },
      legend: { data: ['QPS', 'TPS'], textStyle: { color: textColor, fontSize: 11 }, top: 0, right: 10 },
      grid: { top: 30, left: 45, right: 15, bottom: 25 },
      xAxis: { type: 'category', data: times, axisLine: { lineStyle: { color: axisLine } }, axisLabel: { color: textColor, fontSize: 9 }, splitLine: { show: false } },
      yAxis: { type: 'value', axisLine: { show: false }, axisLabel: { color: textColor, fontSize: 9 }, splitLine: { lineStyle: { color: axisLine, type: 'dashed' } } },
      series: [
        { name: 'QPS', type: 'line', data: history.map(d => d.qps), smooth: true, symbol: 'none', lineStyle: { width: 2, color: '#165DFF' }, areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(22,93,255,0.25)' }, { offset: 1, color: 'rgba(22,93,255,0.02)' }]) }, itemStyle: { color: '#165DFF' } },
        { name: 'TPS', type: 'line', data: history.map(d => d.tps), smooth: true, symbol: 'none', lineStyle: { width: 2, color: '#00B42A', type: 'dashed' }, areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(0,180,42,0.15)' }, { offset: 1, color: 'rgba(0,180,42,0.02)' }]) }, itemStyle: { color: '#00B42A' } }
      ],
      animation: true, animationDuration: 300
    }
  }, [history, isDark])

  if (history.length < 2) {
    return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-tertiary)', fontSize: 12 }}>等待数据采集中...</div>
  }
  return <ReactEChartsCore echarts={echarts} option={option} style={{ height: '100%', width: '100%' }} notMerge lazyUpdate />
}
