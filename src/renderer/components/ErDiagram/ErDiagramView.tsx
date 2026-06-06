import React, { useState, useCallback, useMemo } from 'react'
import ReactFlow, {
  Node,
  Edge,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  MarkerType,
  BackgroundVariant,
  type NodeTypes,
  type EdgeProps,
  getBezierPath,
  BaseEdge,
} from 'reactflow'
import 'reactflow/dist/style.css'
import {
  GitBranch, Link2, ZoomIn, ZoomOut, Maximize2, Download, Loader2
} from 'lucide-react'
import type { ErDiagram, ErNode, ErEdge, ColumnInfo } from '../../../shared/types'

interface ErDiagramViewProps {
  tabId: string
  connectionId: string
  schema: string
}

// ===== Custom Table Node =====
const TableNode: React.FC<{ data: { tableName: string; columns: ColumnInfo[]; selected?: boolean } }> = ({ data }) => {
  return (
    <div style={{
      width: 220,
      background: 'var(--bg-primary)',
      border: '1px solid var(--border-primary)',
      borderRadius: 8,
      boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
      overflow: 'hidden',
      fontSize: 12,
    }}>
      {/* Header */}
      <div style={{
        padding: '6px 10px',
        background: 'var(--bg-secondary)',
        color: 'var(--text-primary)',
        fontWeight: 600,
        borderBottom: '1px solid var(--border-primary)',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      }}>
        📋 {data.tableName}
      </div>

      {/* Columns */}
      <div style={{ padding: '4px 0' }}>
        {data.columns.slice(0, 12).map((col, i) => (
          <div key={i} style={{
            display: 'flex', alignItems: 'center', gap: 4,
            padding: '2px 10px',
            fontFamily: "'JetBrains Mono', monospace",
            color: col.isPrimaryKey ? 'var(--accent)' : 'var(--text-secondary)',
            fontWeight: col.isPrimaryKey ? 600 : 400,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}>
            <span style={{ width: 14, textAlign: 'center', flexShrink: 0 }}>
              {col.isPrimaryKey ? '🔑' : ''}
            </span>
            <span style={{ flex: 1, fontSize: 10 }}>{col.name}</span>
            <span style={{ color: 'var(--text-tertiary)', fontSize: 9 }}>{col.type}</span>
          </div>
        ))}
        {data.columns.length > 12 && (
          <div style={{ padding: '2px 10px', fontSize: 10, color: 'var(--text-tertiary)' }}>
            ... 还有 {data.columns.length - 12} 列
          </div>
        )}
      </div>
    </div>
  )
}

const nodeTypes: NodeTypes = {
  tableNode: TableNode,
}

// ===== Custom Edge with Label =====
const ErEdge: React.FC<EdgeProps> = ({
  id, sourceX, sourceY, targetX, targetY,
  sourcePosition, targetPosition, data, style,
}) => {
  const [edgePath] = getBezierPath({
    sourceX, sourceY, targetX, targetY,
    sourcePosition, targetPosition,
  })

  return (
    <>
      <BaseEdge id={id} path={edgePath} style={{
        ...style,
        strokeWidth: 1.5,
      }} />
      {data?.label && (
        <text
          x={(sourceX + targetX) / 2}
          y={(sourceY + targetY) / 2 - 8}
          textAnchor="middle"
          fill="var(--text-tertiary)"
          fontSize={9}
          fontFamily="'JetBrains Mono', monospace"
          style={{ pointerEvents: 'none' }}
        >
          {data.label}
        </text>
      )}
    </>
  )
}

const edgeTypes = {
  erEdge: ErEdge,
}

// ===== Main Component =====
const ErDiagramView: React.FC<ErDiagramViewProps> = ({ tabId, connectionId, schema }) => {
  const api = (window as any).api
  const [diagram, setDiagram] = useState<ErDiagram | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [nodes, setNodes, onNodesChange] = useNodesState([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])

  // Convert ErDiagram data to React Flow nodes/edges
  const mapToFlow = useCallback((data: ErDiagram) => {
    const flowNodes: Node[] = data.nodes.map((node: ErNode) => ({
      id: node.id,
      type: 'tableNode',
      position: node.position,
      data: { tableName: node.tableName, columns: node.columns },
    }))

    const flowEdges: Edge[] = data.edges.map((edge: ErEdge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      type: 'erEdge',
      animated: false,
      style: {
        stroke: edge.type === 'foreign_key' ? 'var(--accent)' : 'var(--warning)',
        strokeDasharray: edge.type === 'inferred' ? '5,3' : 'none',
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: edge.type === 'foreign_key' ? 'var(--accent)' : 'var(--warning)',
        width: 12,
        height: 12,
      },
      data: {
        label: `${edge.sourceColumn} → ${edge.targetColumn}`,
      },
    }))

    return { nodes: flowNodes, edges: flowEdges }
  }, [])

  const generateFromFk = useCallback(async () => {
    if (!api) return
    setLoading(true)
    setError(null)
    try {
      const result = await api.er.generateFromFk(connectionId, schema)
      setDiagram(result)
      const { nodes: fNodes, edges: fEdges } = mapToFlow(result)
      setNodes(fNodes)
      setEdges(fEdges)
      if (result.nodes.length === 0) setError('没有找到外键关系')
    } catch (err: any) {
      setError(err.message || '生成失败')
    } finally {
      setLoading(false)
    }
  }, [api, connectionId, schema, mapToFlow, setNodes, setEdges])

  const generateFromNaming = useCallback(async () => {
    if (!api) return
    setLoading(true)
    setError(null)
    try {
      const result = await api.er.generateFromNaming(connectionId, schema)
      setDiagram(result)
      const { nodes: fNodes, edges: fEdges } = mapToFlow(result)
      setNodes(fNodes)
      setEdges(fEdges)
      if (result.edges.length === 0) setError('没有推断出命名约定关系')
    } catch (err: any) {
      setError(err.message || '生成失败')
    } finally {
      setLoading(false)
    }
  }, [api, connectionId, schema, mapToFlow, setNodes, setEdges])

  const handleExportPng = useCallback(() => {
    // Use html2canvas-style approach: render the React Flow pane to a canvas
    const container = document.querySelector('.react-flow__viewport') as HTMLElement
    if (!container) return

    // Fallback: use the browser's native approach with SVG foreignObject
    const rect = container.getBoundingClientRect()
    const width = rect.width
    const height = rect.height

    // Clone the container into an SVG foreignObject for rendering
    const svgNS = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(svgNS, 'svg')
    svg.setAttribute('width', String(width))
    svg.setAttribute('height', String(height))
    svg.setAttribute('xmlns', svgNS)

    const fo = document.createElementNS(svgNS, 'foreignObject')
    fo.setAttribute('width', '100%')
    fo.setAttribute('height', '100%')

    const clone = container.cloneNode(true) as HTMLElement
    // Inline computed styles for the clone
    clone.style.width = `${width}px`
    clone.style.height = `${height}px`
    clone.style.transform = 'none'

    fo.appendChild(clone)
    svg.appendChild(fo)

    const svgData = new XMLSerializer().serializeToString(svg)
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(svgBlob)

    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = width * 2
      canvas.height = height * 2
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.scale(2, 2)
      ctx.drawImage(img, 0, 0)
      URL.revokeObjectURL(url)

      const link = document.createElement('a')
      link.download = `er-diagram-${schema}-${Date.now()}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      // If SVG rendering fails, export as SVG file instead
      const link = document.createElement('a')
      link.download = `er-diagram-${schema}-${Date.now()}.svg`
      link.href = URL.createObjectURL(svgBlob)
      link.click()
    }
    img.src = url
  }, [schema])

  // MiniMap node color
  const miniMapNodeColor = useCallback((node: Node) => {
    return 'var(--accent)'
  }, [])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Toolbar */}
      <div style={{
        height: 36, display: 'flex', alignItems: 'center', padding: '0 10px', gap: 6,
        background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-primary)', flexShrink: 0,
        zIndex: 10
      }}>
        <GitBranch size={14} style={{ color: 'var(--accent)' }} />
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>ER 图 — {schema}</span>
        <div style={{ width: 1, height: 16, background: 'var(--border-primary)', margin: '0 4px' }} />
        <button onClick={generateFromFk} disabled={loading} style={tbBtnStyle}>
          <Link2 size={13} /> 外键关系
        </button>
        <button onClick={generateFromNaming} disabled={loading} style={tbBtnStyle}>
          <GitBranch size={13} /> 命名推断
        </button>
        <div style={{ flex: 1 }} />
        {diagram && (
          <>
            <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
              {diagram.nodes.length} 表 · {diagram.edges.length} 关系
            </span>
            <button onClick={handleExportPng} style={tbBtnStyle} title="导出 PNG">
              <Download size={13} /> 导出
            </button>
          </>
        )}
      </div>

      {/* React Flow Canvas */}
      <div style={{ flex: 1, overflow: 'hidden', position: 'relative' }}>
        {loading && (
          <div style={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
            color: 'var(--text-tertiary)', zIndex: 10
          }}>
            <Loader2 size={24} className="animate-spin" />
            <span style={{ fontSize: 12 }}>正在生成 ER 图...</span>
          </div>
        )}

        {error && !loading && !diagram && (
          <div style={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            textAlign: 'center', color: 'var(--text-tertiary)', zIndex: 10
          }}>
            <GitBranch size={40} style={{ marginBottom: 8, opacity: 0.3 }} />
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{error}</p>
            <p style={{ fontSize: 11, marginTop: 4 }}>尝试点击工具栏中的按钮生成 ER 图</p>
          </div>
        )}

        {!diagram && !loading && !error && (
          <div style={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            textAlign: 'center', color: 'var(--text-tertiary)', zIndex: 10
          }}>
            <GitBranch size={48} style={{ marginBottom: 12, opacity: 0.3 }} />
            <p style={{ fontSize: 14, marginBottom: 8 }}>ER 实体关系图</p>
            <p style={{ fontSize: 12 }}>点击工具栏中的"外键关系"或"命名推断"生成</p>
          </div>
        )}

        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          minZoom={0.2}
          maxZoom={3}
          attributionPosition="bottom-left"
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={16} size={1} color="var(--border-secondary)" />
          <Controls
            showInteractive={false}
            style={{
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-primary)',
              borderRadius: 6,
              boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
            }}
          />
          <MiniMap
            nodeColor={miniMapNodeColor}
            maskColor="rgba(0, 0, 0, 0.1)"
            style={{
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-primary)',
              borderRadius: 6,
            }}
          />
        </ReactFlow>
      </div>
    </div>
  )
}

const tbBtnStyle: React.CSSProperties = {
  height: 26, padding: '0 8px', border: '1px solid var(--border-primary)', borderRadius: 4,
  background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 11,
  display: 'flex', alignItems: 'center', gap: 4
}

export default ErDiagramView
