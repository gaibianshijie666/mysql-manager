import React, { useState, useEffect, useCallback } from 'react'
import { Users, Plus, Trash2, Shield, Check, X, RefreshCw, Key } from 'lucide-react'
import { MYSQL_PRIVILEGES } from '../../../shared/constants'
import type { UserInfo, GrantInfo } from '../../../shared/types'

interface UserManagerProps {
  connectionId: string
}

const UserManager: React.FC<UserManagerProps> = ({ connectionId }) => {
  const api = (window as any).api
  const [users, setUsers] = useState<UserInfo[]>([])
  const [selectedUser, setSelectedUser] = useState<UserInfo | null>(null)
  const [loading, setLoading] = useState(false)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [newUser, setNewUser] = useState({ username: '', host: '%', password: '' })
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<UserInfo | null>(null)

  // Privilege editing
  const [privileges, setPrivileges] = useState<Set<string>>(new Set())
  const [grantOption, setGrantOption] = useState(false)

  const loadUsers = useCallback(async () => {
    if (!api) return
    setLoading(true)
    try {
      const list = await api.user.list(connectionId)
      setUsers(list || [])
    } catch (err: any) {
      console.error('Failed to load users:', err)
    } finally {
      setLoading(false)
    }
  }, [api, connectionId])

  useEffect(() => { loadUsers() }, [loadUsers])

  useEffect(() => {
    if (selectedUser) {
      const privSet = new Set<string>()
      for (const g of selectedUser.grants) {
        if (g.privilege !== 'GRANT OPTION' && g.privilege !== 'USAGE') {
          privSet.add(g.privilege)
        }
      }
      const hasGrant = selectedUser.grants.some(g => g.grantOption || g.privilege === 'GRANT OPTION')
      setPrivileges(privSet)
      setGrantOption(hasGrant)
    }
  }, [selectedUser])

  const handleAddUser = useCallback(async () => {
    if (!api || !newUser.username) return
    try {
      await api.user.create(connectionId, newUser)
      setShowAddDialog(false)
      setNewUser({ username: '', host: '%', password: '' })
      loadUsers()
    } catch (err: any) {
      alert('创建用户失败: ' + err.message)
    }
  }, [api, connectionId, newUser, loadUsers])

  const handleDeleteUser = useCallback(async (user: UserInfo) => {
    if (!api) return
    try {
      await api.user.drop(connectionId, user.username, user.host)
      setShowDeleteConfirm(null)
      if (selectedUser?.username === user.username) setSelectedUser(null)
      loadUsers()
    } catch (err: any) {
      alert('删除用户失败: ' + err.message)
    }
  }, [api, connectionId, loadUsers, selectedUser])

  const handleApplyPrivileges = useCallback(async () => {
    if (!api || !selectedUser) return
    try {
      // Compute which privileges to revoke and which to grant
      const originalPrivs = new Set<string>()
      for (const g of selectedUser.grants) {
        if (g.privilege !== 'GRANT OPTION' && g.privilege !== 'USAGE') {
          originalPrivs.add(g.privilege)
        }
      }

      const toRevoke = Array.from(originalPrivs).filter(p => !privileges.has(p))
      const toGrant = Array.from(privileges).filter(p => !originalPrivs.has(p) && p !== 'USAGE')

      // Revoke removed privileges
      if (toRevoke.length > 0) {
        await api.user.revoke(connectionId, {
          username: selectedUser.username, host: selectedUser.host,
          privileges: toRevoke
        })
      }

      // Grant new privileges
      if (toGrant.length > 0) {
        await api.user.grant(connectionId, {
          username: selectedUser.username, host: selectedUser.host,
          privileges: toGrant, grantOption
        })
      }

      loadUsers()
    } catch (err: any) {
      alert('权限修改失败: ' + err.message)
    }
  }, [api, connectionId, selectedUser, privileges, grantOption, loadUsers])

  return (
    <div style={{ display: 'flex', height: '100%', overflow: 'hidden' }}>
      {/* User list */}
      <div style={{ width: 280, borderRight: '1px solid var(--border-primary)', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
        <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border-primary)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
            <Users size={13} style={{ marginRight: 6 }} />用户列表 ({users.length})
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            <button onClick={loadUsers} disabled={loading} style={iconBtnStyle} title="刷新">
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            </button>
            <button onClick={() => setShowAddDialog(true)} style={iconBtnStyle} title="添加用户">
              <Plus size={13} />
            </button>
          </div>
        </div>
        <div style={{ flex: 1, overflow: 'auto' }}>
          {users.map((user) => (
            <div
              key={`${user.username}@${user.host}`}
              onClick={() => setSelectedUser(user)}
              style={{
                padding: '8px 12px', cursor: 'pointer', fontSize: 12,
                background: selectedUser?.username === user.username && selectedUser?.host === user.host ? 'var(--bg-active)' : 'transparent',
                borderBottom: '1px solid var(--border-secondary)',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center'
              }}
              onMouseEnter={e => { if (selectedUser?.username !== user.username) e.currentTarget.style.background = 'var(--bg-hover)' }}
              onMouseLeave={e => { if (selectedUser?.username !== user.username) e.currentTarget.style.background = 'transparent' }}
            >
              <div>
                <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{user.username}</div>
                <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>@{user.host}</div>
              </div>
              <button onClick={e => { e.stopPropagation(); setShowDeleteConfirm(user) }} style={{ border: 'none', background: 'transparent', color: 'var(--text-tertiary)', cursor: 'pointer', padding: 2 }}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}
          {users.length === 0 && !loading && (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 12 }}>
              {loading ? '加载中...' : '无用户数据'}
            </div>
          )}
        </div>
      </div>

      {/* Privilege matrix */}
      <div style={{ flex: 1, overflow: 'auto', padding: 16 }}>
        {selectedUser ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
              <Shield size={16} style={{ color: 'var(--accent)' }} />
              <span style={{ fontSize: 14, fontWeight: 600 }}>{selectedUser.username}@{selectedUser.host}</span>
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12 }}>全局权限 (*.*):</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {MYSQL_PRIVILEGES.map(priv => (
                <label key={priv} style={{
                  display: 'flex', alignItems: 'center', gap: 6, padding: '6px 8px',
                  borderRadius: 4, fontSize: 12, cursor: 'pointer',
                  background: privileges.has(priv) ? 'rgba(22,93,255,0.08)' : 'transparent',
                  border: `1px solid ${privileges.has(priv) ? 'var(--accent)' : 'transparent'}`
                }}>
                  <input type="checkbox" checked={privileges.has(priv)}
                    onChange={e => {
                      const next = new Set(privileges)
                      e.target.checked ? next.add(priv) : next.delete(priv)
                      setPrivileges(next)
                    }} />
                  <span style={{ color: 'var(--text-primary)' }}>{priv}</span>
                </label>
              ))}
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 12, fontSize: 12, padding: '6px 0' }}>
              <input type="checkbox" checked={grantOption} onChange={e => setGrantOption(e.target.checked)} />
              <span style={{ fontWeight: 500 }}>GRANT OPTION</span>
            </label>
            <div style={{ marginTop: 16 }}>
              <button onClick={handleApplyPrivileges} style={{
                height: 32, padding: '0 16px', border: 'none', borderRadius: 6,
                background: 'var(--accent)', color: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 500
              }}>
                <Check size={13} style={{ marginRight: 4 }} /> 应用权限
              </button>
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-tertiary)', fontSize: 13 }}>
            选择左侧用户查看权限
          </div>
        )}
      </div>

      {/* Add User Dialog */}
      {showAddDialog && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ width: 380, background: 'var(--bg-primary)', borderRadius: 12, boxShadow: '0 20px 60px rgba(0,0,0,0.3)', padding: 20 }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Plus size={16} /> 新建用户
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input value={newUser.username} onChange={e => setNewUser(p => ({ ...p, username: e.target.value }))}
                placeholder="用户名" style={inputStyle} />
              <input value={newUser.host} onChange={e => setNewUser(p => ({ ...p, host: e.target.value }))}
                placeholder="主机 (默认 %)" style={inputStyle} />
              <input value={newUser.password} onChange={e => setNewUser(p => ({ ...p, password: e.target.value }))}
                type="password" placeholder="密码" style={inputStyle} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button onClick={() => setShowAddDialog(false)} style={dialogBtnStyle}>取消</button>
              <button onClick={handleAddUser} disabled={!newUser.username} style={{ ...dialogBtnStyle, background: 'var(--accent)', color: '#fff' }}>创建</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {showDeleteConfirm && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ width: 360, background: 'var(--bg-primary)', borderRadius: 12, padding: 20 }}>
            <h3 style={{ fontSize: 14, marginBottom: 8 }}>确认删除</h3>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              确定要删除用户 <b>{showDeleteConfirm.username}@{showDeleteConfirm.host}</b> 吗？
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button onClick={() => setShowDeleteConfirm(null)} style={dialogBtnStyle}>取消</button>
              <button onClick={() => handleDeleteUser(showDeleteConfirm)} style={{ ...dialogBtnStyle, background: 'var(--error)', color: '#fff' }}>删除</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const iconBtnStyle: React.CSSProperties = {
  border: 'none', background: 'transparent', color: 'var(--text-tertiary)',
  cursor: 'pointer', padding: 4, display: 'flex', borderRadius: 3
}

const inputStyle: React.CSSProperties = {
  height: 32, padding: '0 8px', border: '1px solid var(--border-primary)', borderRadius: 4,
  background: 'var(--bg-input)', color: 'var(--text-primary)', fontSize: 12, outline: 'none'
}

const dialogBtnStyle: React.CSSProperties = {
  height: 32, padding: '0 16px', border: '1px solid var(--border-primary)', borderRadius: 6,
  background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 12
}

export default UserManager
