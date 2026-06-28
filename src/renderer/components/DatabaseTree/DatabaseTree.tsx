import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import {
  Database,
  Table2,
  Columns3,
  Key,
  Eye,
  Cog,
  Zap,
  ChevronRight,
  ChevronDown,
  FolderOpen,
  RefreshCw,
  Loader2,
  Search,
  Plus,
  Trash2,
  Wrench,
  GitBranch
} from 'lucide-react'
import { useUIStore } from '../../stores/ui-store'
import { useWorkspaceStore } from '../../stores/workspace-store'

interface TreeNode {
  key: string
  title: string
  icon: React.ReactNode
  type:
    | 'database'
    | 'tables-group'
    | 'views-group'
    | 'procedures-group'
    | 'triggers-group'
    | 'table'
    | 'view'
    | 'column'
    | 'index'
  isLeaf: boolean
  children?: TreeNode[]
  loading?: boolean
  schema?: string
  table?: string
}

interface ContextMenuState {
  x: number
  y: number
  node: TreeNode
}

interface DatabaseTreeProps {
  connectionId: string
}

const DatabaseTree: React.FC<DatabaseTreeProps> = ({ connectionId }) => {
  const [treeData, setTreeData] = useState<TreeNode[]>([])
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set())
  const [loadingKeys, setLoadingKeys] = useState<Set<string>>(new Set())
  const [searchText, setSearchText] = useState('')
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)
  const { setActiveConnectionId, setActiveDatabase } = useUIStore()
  const { openTab } = useWorkspaceStore()
  const contextMenuRef = useRef<HTMLDivElement>(null)

  const loadDatabases = useCallback(async () => {
    setLoadingKeys((prev) => new Set(prev).add('root'))
    try {
      const databases = await window.api.metadata.listDatabases(connectionId)
      const nodes: TreeNode[] = databases
        .filter((db) => !db.isSystem)
        .map((db) => ({
          key: `db-${db.name}`,
          title: db.name,
          icon: <Database size={14} style={{ color: 'var(--accent)' }} />,
          type: 'database' as const,
          isLeaf: false,
          schema: db.name
        }))
      setTreeData(nodes)
    } catch (err) {
      console.error('Failed to load databases:', err)
    } finally {
      setLoadingKeys((prev) => {
        const next = new Set(prev)
        next.delete('root')
        return next
      })
    }
  }, [connectionId])

  useEffect(() => {
    loadDatabases()
  }, [loadDatabases])

  useEffect(() => {
    const handleClick = () => setContextMenu(null)
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [])

  const handleExpand = useCallback(
    async (nodeKey: string, node: TreeNode) => {
      if (expandedKeys.has(nodeKey)) {
        setExpandedKeys((prev) => {
          const next = new Set(prev)
          next.delete(nodeKey)
          return next
        })
        return
      }
      setExpandedKeys((prev) => new Set(prev).add(nodeKey))
      // 展开数据库节点时记录为"当前数据库"，供 AI 助手等无标签页场景使用
      if (node.type === 'database' && node.schema) {
        setActiveConnectionId(connectionId)
        setActiveDatabase(node.schema)
      }
      if (node.children && node.children.length > 0) return
      setLoadingKeys((prev) => new Set(prev).add(nodeKey))

      try {
        let children: TreeNode[] = []
        if (node.type === 'database') {
          children = [
            {
              key: `${nodeKey}-tables`,
              title: '表',
              icon: <FolderOpen size={14} style={{ color: '#ff9a2e' }} />,
              type: 'tables-group',
              isLeaf: false,
              schema: node.schema
            },
            {
              key: `${nodeKey}-views`,
              title: '视图',
              icon: <Eye size={14} style={{ color: '#7b61ff' }} />,
              type: 'views-group',
              isLeaf: false,
              schema: node.schema
            },
            {
              key: `${nodeKey}-procedures`,
              title: '存储过程',
              icon: <Cog size={14} style={{ color: '#f76560' }} />,
              type: 'procedures-group',
              isLeaf: false,
              schema: node.schema
            },
            {
              key: `${nodeKey}-triggers`,
              title: '触发器',
              icon: <Zap size={14} style={{ color: '#ffb400' }} />,
              type: 'triggers-group',
              isLeaf: false,
              schema: node.schema
            }
          ]
        } else if (node.type === 'tables-group') {
          const tables = await window.api.metadata.listTables(connectionId, node.schema!)
          children = tables
            .filter((t) => t.type === 'table')
            .map((t) => ({
              key: `${nodeKey}-table-${t.name}`,
              title: t.name,
              icon: <Table2 size={14} style={{ color: 'var(--success)' }} />,
              type: 'table' as const,
              isLeaf: false,
              schema: node.schema,
              table: t.name
            }))
        } else if (node.type === 'views-group') {
          const views = await window.api.metadata.listViews(connectionId, node.schema!)
          children = views.map((v) => ({
            key: `${nodeKey}-view-${v.name}`,
            title: v.name,
            icon: <Eye size={14} style={{ color: '#7b61ff' }} />,
            type: 'view' as const,
            isLeaf: true,
            schema: node.schema,
            table: v.name
          }))
        } else if (node.type === 'procedures-group') {
          const procs = await window.api.metadata.listProcedures(connectionId, node.schema!)
          children = procs.map((p) => ({
            key: `${nodeKey}-proc-${p.name}`,
            title: p.name,
            icon: <Cog size={14} style={{ color: '#f76560' }} />,
            type: 'column' as const,
            isLeaf: true,
            schema: node.schema
          }))
        } else if (node.type === 'triggers-group') {
          const triggers = await window.api.metadata.listTriggers(connectionId, node.schema!)
          children = triggers.map((t) => ({
            key: `${nodeKey}-trigger-${t.name}`,
            title: t.name,
            icon: <Zap size={14} style={{ color: '#ffb400' }} />,
            type: 'column' as const,
            isLeaf: true,
            schema: node.schema
          }))
        } else if (node.type === 'table') {
          const columns = await window.api.metadata.listColumns(
            connectionId,
            node.schema!,
            node.table!
          )
          children = columns.map((col) => ({
            key: `${nodeKey}-col-${col.name}`,
            title: `${col.name}  ${col.type}`,
            icon: col.isPrimaryKey ? (
              <Key size={13} style={{ color: '#ffb400' }} />
            ) : (
              <Columns3 size={13} style={{ color: 'var(--text-tertiary)' }} />
            ),
            type: 'column' as const,
            isLeaf: true,
            schema: node.schema,
            table: node.table
          }))
        }
        setTreeData((prev) => updateTreeNode(prev, nodeKey, { children }))
      } catch (err) {
        console.error('Failed to load tree node:', err)
      } finally {
        setLoadingKeys((prev) => {
          const next = new Set(prev)
          next.delete(nodeKey)
          return next
        })
      }
    },
    [connectionId, expandedKeys, searchText]
  )

  const handleNodeClick = useCallback(
    (node: TreeNode) => {
      if (node.type === 'table')
        openTab('data-browser', node.table!, 'table', {
          connectionId,
          schema: node.schema,
          table: node.table
        })
      else if (node.type === 'view')
        openTab('data-browser', node.table!, 'eye', {
          connectionId,
          schema: node.schema,
          table: node.table
        })
    },
    [connectionId, openTab]
  )

  const handleContextMenu = useCallback((e: React.MouseEvent, node: TreeNode) => {
    e.preventDefault()
    setContextMenu({ x: e.clientX, y: e.clientY, node })
  }, [])

  const handleContextAction = useCallback(
    (action: string, node: TreeNode) => {
      setContextMenu(null)
      switch (action) {
        case 'open-data':
          openTab('data-browser', node.table || node.title, 'table', {
            connectionId,
            schema: node.schema,
            table: node.table || node.title
          })
          break
        case 'open-designer':
          openTab('table-designer', `设计: ${node.table || node.title}`, 'wrench', {
            connectionId,
            schema: node.schema,
            table: node.table
          })
          break
        case 'new-table':
          openTab('table-designer', '新建表', 'plus', { connectionId, schema: node.schema })
          break
        case 'er-diagram':
          openTab('er-diagram', `ER 图: ${node.schema}`, 'git-branch', {
            connectionId,
            schema: node.schema
          })
          break
        case 'drop-table':
          if (node.table && confirm(`确定要删除表 ${node.table} 吗？此操作不可撤销。`)) {
            const api = (window as any).api
            if (api)
              api.table
                .drop(connectionId, node.schema, node.table)
                .then(() => loadDatabases())
                .catch((err: any) => alert('删除失败: ' + err.message))
          }
          break
      }
    },
    [connectionId, openTab, loadDatabases]
  )

  const filteredTreeData = useMemo(() => {
    if (!searchText.trim()) return treeData
    const lower = searchText.toLowerCase()
    function filterNode(node: TreeNode): TreeNode | null {
      if (node.type === 'table' && node.title.toLowerCase().includes(lower)) return node
      if (node.children) {
        const filtered = node.children.map(filterNode).filter((n): n is TreeNode => n !== null)
        if (filtered.length > 0) return { ...node, children: filtered }
      }
      if (!node.isLeaf && !node.children) return node
      return null
    }
    return treeData.map(filterNode).filter((n): n is TreeNode => n !== null)
  }, [treeData, searchText])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* 头部 — CSS 类 */}
      <div className="panel-header-sm" style={{ justifyContent: 'space-between' }}>
        <span className="panel-label">数据库</span>
        <button className="act-btn" onClick={loadDatabases} title="刷新">
          <RefreshCw size={12} />
        </button>
      </div>

      {/* 搜索 — CSS 类 */}
      <div style={{ padding: '6px 8px' }}>
        <div className="input-wrap">
          <Search size={12} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
          <input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="搜索表..."
          />
        </div>
      </div>

      {/* 树 */}
      <div style={{ flex: 1, overflow: 'auto', padding: '0 4px' }}>
        {loadingKeys.has('root') ? (
          <div
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
          >
            <Loader2 size={16} className="animate-pulse" style={{ color: 'var(--accent)' }} />
            <span style={{ marginLeft: 8, fontSize: 12, color: 'var(--text-tertiary)' }}>
              加载中...
            </span>
          </div>
        ) : (
          <div style={{ fontSize: 12 }}>
            {filteredTreeData.map((node) => (
              <TreeNodeItem
                key={node.key}
                node={node}
                depth={0}
                expanded={expandedKeys}
                loading={loadingKeys}
                onExpand={handleExpand}
                onClick={handleNodeClick}
                onContextMenu={handleContextMenu}
              />
            ))}
          </div>
        )}
      </div>

      {/* 右键菜单 — CSS 类 */}
      {contextMenu && (
        <div
          ref={contextMenuRef}
          className="context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          {getContextMenuItems(contextMenu.node).map((item, i) =>
            item === 'divider' ? (
              <div key={i} className="context-menu-divider" />
            ) : (
              <button
                key={i}
                className={`context-menu-item ${item.danger ? 'context-menu-item-danger' : ''}`}
                onClick={() => handleContextAction(item.action, contextMenu.node)}
              >
                {item.icon} {item.label}
              </button>
            )
          )}
        </div>
      )}
    </div>
  )
}

interface ContextMenuItem {
  label: string
  action: string
  icon: React.ReactNode
  danger?: boolean
}

function getContextMenuItems(node: TreeNode): (ContextMenuItem | 'divider')[] {
  const items: (ContextMenuItem | 'divider')[] = []
  if (node.type === 'tables-group') {
    items.push({ label: '新建表', action: 'new-table', icon: <Plus size={13} /> })
    items.push({ label: 'ER 关系图', action: 'er-diagram', icon: <GitBranch size={13} /> })
  }
  if (node.type === 'table') {
    items.push({ label: '查看数据', action: 'open-data', icon: <Table2 size={13} /> })
    items.push({ label: '设计表', action: 'open-designer', icon: <Wrench size={13} /> })
    items.push('divider')
    items.push({ label: '删除表', action: 'drop-table', icon: <Trash2 size={13} />, danger: true })
  }
  if (node.type === 'database') {
    items.push({ label: '新建表', action: 'new-table', icon: <Plus size={13} /> })
    items.push({ label: 'ER 关系图', action: 'er-diagram', icon: <GitBranch size={13} /> })
  }
  return items
}

interface TreeNodeItemProps {
  node: TreeNode
  depth: number
  expanded: Set<string>
  loading: Set<string>
  onExpand: (key: string, node: TreeNode) => void
  onClick: (node: TreeNode) => void
  onContextMenu: (e: React.MouseEvent, node: TreeNode) => void
}

const TreeNodeItem: React.FC<TreeNodeItemProps> = ({
  node,
  depth,
  expanded,
  loading,
  onExpand,
  onClick,
  onContextMenu
}) => {
  const isExpanded = expanded.has(node.key)
  const isLoading = loading.has(node.key)
  const hasChildren = !node.isLeaf

  return (
    <div>
      <div
        className="hover-item"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '3px 6px 3px 0',
          paddingLeft: depth * 16 + 8,
          borderRadius: 4,
          color: 'var(--text-secondary)'
        }}
        onClick={() => {
          if (hasChildren) onExpand(node.key, node)
          else onClick(node)
        }}
        onContextMenu={(e) => onContextMenu(e, node)}
      >
        {hasChildren ? (
          isLoading ? (
            <Loader2 size={12} className="animate-pulse" style={{ flexShrink: 0 }} />
          ) : isExpanded ? (
            <ChevronDown size={12} style={{ flexShrink: 0 }} />
          ) : (
            <ChevronRight size={12} style={{ flexShrink: 0 }} />
          )
        ) : (
          <span style={{ width: 12, flexShrink: 0 }} />
        )}
        <span style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>{node.icon}</span>
        <span
          style={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            fontSize: 12
          }}
        >
          {node.title}
        </span>
      </div>
      {isExpanded && node.children && (
        <div>
          {node.children.map((child) => (
            <TreeNodeItem
              key={child.key}
              node={child}
              depth={depth + 1}
              expanded={expanded}
              loading={loading}
              onExpand={onExpand}
              onClick={onClick}
              onContextMenu={onContextMenu}
            />
          ))}
          {node.children.length === 0 && !isLoading && (
            <div
              style={{
                paddingLeft: (depth + 1) * 16 + 8 + 16,
                fontSize: 11,
                color: 'var(--text-tertiary)',
                padding: '4px 0'
              }}
            >
              （空）
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function updateTreeNode(
  nodes: TreeNode[],
  targetKey: string,
  update: Partial<TreeNode>
): TreeNode[] {
  return nodes.map((node) => {
    if (node.key === targetKey) return { ...node, ...update }
    if (node.children)
      return { ...node, children: updateTreeNode(node.children, targetKey, update) }
    return node
  })
}

export default DatabaseTree
