import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { GrantInfo } from '../../shared/types'

vi.mock('./connection.service', () => ({
  connectionService: { query: vi.fn() }
}))

import { connectionService } from './connection.service'
import { userService } from './user.service'

const queryMock = vi.mocked(connectionService.query)

describe('user.service — SQL 拼接安全', () => {
  beforeEach(() => { vi.clearAllMocks() })

  describe('createUser', () => {
    it('正常账号名生成标准 SQL，密码走参数化', async () => {
      await userService.createUser('c1', { username: 'appuser', host: '%', password: 'secret' })
      const [, sql, params] = queryMock.mock.calls[0]
      expect(sql).toBe("CREATE USER 'appuser'@'%' IDENTIFIED BY ?")
      expect(params).toEqual(['secret'])
    })

    it('用户名含单引号被转义（防注入）', async () => {
      await userService.createUser('c1', { username: "ad'min", host: '%', password: 'p' })
      const sql = queryMock.mock.calls[0][1] as string
      // 经典注入：a'@'evil 想逃逸出额外账号
      expect(sql).toBe("CREATE USER 'ad''min'@'%' IDENTIFIED BY ?")
    })

    it('注入 payload 被困在字符串字面量内', async () => {
      await userService.createUser('c1', { username: "x' -- ", host: '%', password: 'p' })
      const sql = queryMock.mock.calls[0][1] as string
      expect(sql).toBe("CREATE USER 'x'' -- '@'%' IDENTIFIED BY ?")
    })
  })

  describe('dropUser / setPassword / showGrants', () => {
    it('dropUser 转义账号名', async () => {
      await userService.dropUser('c1', "o'b", 'localhost')
      expect(queryMock.mock.calls[0][1]).toBe("DROP USER IF EXISTS 'o''b'@'localhost'")
    })

    it('setPassword 转义账号名，密码参数化', async () => {
      await userService.setPassword('c1', 'appuser', '%', 'newpass')
      const [, sql, params] = queryMock.mock.calls[0]
      expect(sql).toBe("ALTER USER 'appuser'@'%' IDENTIFIED BY ?")
      expect(params).toEqual(['newpass'])
    })

    it('showGrants 转义账号名', async () => {
      queryMock.mockResolvedValue([])
      await userService.showGrants('c1', "na'me", '%')
      expect(queryMock.mock.calls[0][1]).toBe("SHOW GRANTS FOR 'na''me'@'%'")
    })
  })

  describe('grantPrivileges / revokePrivileges', () => {
    it('全局权限 + 标准账号', async () => {
      await userService.grantPrivileges('c1', {
        username: 'appuser', host: '%', privileges: ['SELECT', 'INSERT'],
        grantOption: true
      })
      expect(queryMock.mock.calls[0][1]).toBe(
        "GRANT SELECT, INSERT ON *.* TO 'appuser'@'%' WITH GRANT OPTION"
      )
    })

    it('库级权限：库名转义', async () => {
      await userService.grantPrivileges('c1', {
        username: 'appuser', host: '%', privileges: ['select'], schema: 'shop',
        grantOption: false
      })
      expect(queryMock.mock.calls[0][1]).toBe(
        "GRANT SELECT ON `shop`.* TO 'appuser'@'%'"
      )
    })

    it('表级权限：库名表名转义', async () => {
      await userService.grantPrivileges('c1', {
        username: 'appuser', host: '%', privileges: ['UPDATE'], schema: 'shop', table: 'orders',
        grantOption: false
      })
      expect(queryMock.mock.calls[0][1]).toBe(
        "GRANT UPDATE ON `shop`.`orders` TO 'appuser'@'%'"
      )
    })

    it('库名含反引号被转义（防注入）', async () => {
      await userService.grantPrivileges('c1', {
        username: 'u', host: '%', privileges: ['SELECT'], schema: 'o`db', table: 't`1',
        grantOption: false
      })
      const sql = queryMock.mock.calls[0][1] as string
      expect(sql).toBe("GRANT SELECT ON `o``db`.`t``1` TO 'u'@'%'")
    })

    it('非法权限名被白名单过滤', async () => {
      await userService.grantPrivileges('c1', {
        username: 'u', host: '%',
        privileges: ['SELECT', "SELECT; DROP USER x", "ALL' OR '1'='1"],
        grantOption: false
      })
      const sql = queryMock.mock.calls[0][1] as string
      // 只剩合法的 SELECT
      expect(sql).toBe("GRANT SELECT ON *.* TO 'u'@'%'")
    })

    it('权限全部非法时抛错（不执行 SQL）', async () => {
      await expect(
        userService.grantPrivileges('c1', {
          username: 'u', host: '%', privileges: ['EVIL; DROP TABLE x'],
          grantOption: false
        })
      ).rejects.toThrow('合法')
      expect(queryMock).not.toHaveBeenCalled()
    })

    it('revokePrivileges 镜像 GRANT 行为', async () => {
      await userService.revokePrivileges('c1', {
        username: 'appuser', host: '%', privileges: ['INSERT', 'UPDATE'], schema: 'shop',
        grantOption: false
      })
      expect(queryMock.mock.calls[0][1]).toBe(
        "REVOKE INSERT, UPDATE ON `shop`.* FROM 'appuser'@'%'"
      )
    })
  })

  describe('parseGrantString — 解析 GRANT 结果', () => {
    // showGrants 返回的原始行会调用 parseGrantString，此处间接验证
    it('解析库.表级 GRANT', async () => {
      queryMock.mockResolvedValue([
        { 'Grants for u@%': 'GRANT SELECT, INSERT ON `shop`.`orders` TO `u`@`%`' }
      ])
      const grants = await userService.showGrants('c1', 'u', '%')
      expect(grants.length).toBe(2)
      expect(grants[0]).toMatchObject({ privilege: 'SELECT', schema: 'shop', table: 'orders' })
    })

    it('解析全局 GRANT', async () => {
      queryMock.mockResolvedValue([
        { 'Grants for u@%': 'GRANT USAGE ON *.* TO `u`@`%`' }
      ])
      const grants = await userService.showGrants('c1', 'u', '%')
      expect(grants[0]).toMatchObject({ privilege: 'USAGE', schema: '*', table: '*' })
    })

    it('识别 GRANT OPTION', async () => {
      queryMock.mockResolvedValue([
        { 'Grants for u@%': 'GRANT ALL PRIVILEGES ON *.* TO `u`@`%` WITH GRANT OPTION' }
      ])
      const grants = await userService.showGrants('c1', 'u', '%')
      const grantOpt = grants.find((g) => g.privilege === 'GRANT OPTION')
      expect(grantOpt?.grantOption).toBe(true)
    })
  })

  describe('listUsers', () => {
    it('聚合用户与其权限（grants 查询失败时容错）', async () => {
      let call = 0
      queryMock.mockImplementation(async (_id: string, sql: string) => {
        call++
        if (/FROM mysql\.user/i.test(sql)) {
          return [{ User: 'root', Host: 'localhost' }]
        }
        if (call === 2) throw new Error('no priv') // showGrants 失败
        return [{ 'Grants for root@localhost': 'GRANT USAGE ON *.* TO `root`@`localhost`' }]
      })
      const users = await userService.listUsers('c1')
      expect(users).toHaveLength(1)
      expect(users[0].username).toBe('root')
    })
  })
})
