import { connectionService } from './connection.service'
import type { UserInfo, GrantInfo, CreateUserInput, GrantInput } from '../../shared/types'
import logger from '../utils/logger'

class UserService {
  /**
   * 列出所有用户
   */
  async listUsers(connId: string): Promise<UserInfo[]> {
    const rows = await connectionService.query<any>(
      connId,
      `SELECT User, Host FROM mysql.user ORDER BY User, Host`
    )

    const users: UserInfo[] = []
    for (const row of rows) {
      const username = row.User
      const host = row.Host
      let grants: GrantInfo[] = []
      try {
        grants = await this.showGrants(connId, username, host)
      } catch {
        // May not have privileges to see grants
      }
      users.push({ username, host, grants })
    }

    return users
  }

  /**
   * 创建用户
   */
  async createUser(connId: string, input: CreateUserInput): Promise<void> {
    const sql = `CREATE USER '${input.username}'@'${input.host}' IDENTIFIED BY ?`
    await connectionService.query(connId, sql, [input.password])
    logger.info(`User created: ${input.username}@${input.host}`)
  }

  /**
   * 删除用户
   */
  async dropUser(connId: string, username: string, host: string): Promise<void> {
    await connectionService.query(
      connId,
      `DROP USER IF EXISTS '${username}'@'${host}'`
    )
    logger.info(`User dropped: ${username}@${host}`)
  }

  /**
   * 设置密码
   */
  async setPassword(
    connId: string,
    username: string,
    host: string,
    password: string
  ): Promise<void> {
    await connectionService.query(
      connId,
      `ALTER USER '${username}'@'${host}' IDENTIFIED BY ?`,
      [password]
    )
  }

  /**
   * 查看 GRANT 信息
   */
  async showGrants(connId: string, username: string, host: string): Promise<GrantInfo[]> {
    const rows = await connectionService.query<any>(
      connId,
      `SHOW GRANTS FOR '${username}'@'${host}'`
    )

    const grants: GrantInfo[] = []
    for (const row of rows) {
      const grantStr = Object.values(row)[0] as string
      const parsed = this.parseGrantString(grantStr)
      grants.push(...parsed)
    }

    return grants
  }

  /**
   * 授予权限
   */
  async grantPrivileges(connId: string, input: GrantInput): Promise<void> {
    const privs = input.privileges.join(', ')
    let target = '*.*'
    if (input.schema && input.table) {
      target = `\`${input.schema}\`.\`${input.table}\``
    } else if (input.schema) {
      target = `\`${input.schema}\`.*`
    }

    const sql = `GRANT ${privs} ON ${target} TO '${input.username}'@'${input.host}'${input.grantOption ? ' WITH GRANT OPTION' : ''}`
    await connectionService.query(connId, sql)
    logger.info(`Granted ${privs} on ${target} to ${input.username}@${input.host}`)
  }

  /**
   * 撤销权限
   */
  async revokePrivileges(connId: string, input: GrantInput): Promise<void> {
    const privs = input.privileges.join(', ')
    let target = '*.*'
    if (input.schema && input.table) {
      target = `\`${input.schema}\`.\`${input.table}\``
    } else if (input.schema) {
      target = `\`${input.schema}\`.*`
    }

    const sql = `REVOKE ${privs} ON ${target} FROM '${input.username}'@'${input.host}'`
    await connectionService.query(connId, sql)
    logger.info(`Revoked ${privs} on ${target} from ${input.username}@${input.host}`)
  }

  // ---- Helpers ----

  private parseGrantString(grantStr: string): GrantInfo[] {
    const grants: GrantInfo[] = []
    // Pattern: GRANT SELECT, INSERT ON `db`.`table` TO 'user'@'host'
    const match = grantStr.match(
      /^GRANT\s+(.+?)\s+ON\s+(.+?)\s+TO\s+/i
    )
    if (!match) return grants

    const privStr = match[1]
    const target = match[2].trim()

    // Parse target: *.* or `db`.* or `db`.`table`
    let schema = '*'
    let table = '*'
    if (target === '*.*') {
      // Global
    } else {
      const targetMatch = target.match(/^`(.+?)`\.(?:`(.+?)`|\*)$/)
      if (targetMatch) {
        schema = targetMatch[1]
        table = targetMatch[2] || '*'
      }
    }

    const privileges = privStr.split(',').map((p) => p.trim())
    const hasGrantOption = grantStr.includes('GRANT OPTION')

    for (const priv of privileges) {
      grants.push({
        privilege: priv,
        schema,
        table,
        grantOption: false
      })
    }

    if (hasGrantOption) {
      grants.push({
        privilege: 'GRANT OPTION',
        schema,
        table,
        grantOption: true
      })
    }

    return grants
  }
}

export const userService = new UserService()
