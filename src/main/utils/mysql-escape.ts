/**
 * MySQL SQL 拼接安全工具
 *
 * 背景：user.service 等处需要拼接包含用户名、主机、库名、表名的 SQL。
 * 这些值无法全部用 mysql2 的参数化占位符 ?（CREATE/GRANT 语句的账号名、
 * GRANT 的目标对象等位置 MySQL 不支持占位符），因此必须手工转义，否则
 * 存在 SQL 注入风险——例如用户名输入 `a'@'b` 会逃逸出预期的账号范围。
 *
 * 本模块集中提供两类转义与一类校验，供所有字符串拼接 SQL 复用。
 */

/**
 * 转义 MySQL 字符串字面量（用于 '...' 单引号包裹的值，如账号名）。
 *
 * 规则（与 mysql2 转义一致）：反斜杠 → `\\`，单引号 → `''`，NUL → `\0`。
 * 转义后的字符串应再用单引号包裹使用。
 */
export function escapeMysqlString(value: string): string {
  if (value === undefined || value === null) return ''
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/\0/g, '\\0')
    .replace(/'/g, "''")
}

/**
 * 包裹一个 MySQL 字符串字面量：自动转义并加单引号。
 * 用于 `'user'@'host'` 这类位置。
 *
 * 示例：quoteString("o'brien") → "'o''brien'"
 */
export function quoteMysqlString(value: string): string {
  return `'${escapeMysqlString(value)}'`
}

/**
 * 转义并包裹一个 MySQL 标识符（用于 `...` 反引号包裹的库名/表名）。
 *
 * 规则：标识符内的反引号 → `` `` ``（双反引号）。
 *
 * 示例：quoteIdent("o`db") → "`o``db`"
 */
export function quoteIdent(value: string): string {
  if (value === undefined || value === null) return '``'
  return '`' + String(value).replace(/`/g, '``') + '`'
}

/**
 * MySQL 账号名引用：`'user'@'host'` 形式。
 * 用于 CREATE USER / DROP USER / GRANT / REVOKE / SHOW GRANTS 等语句。
 */
export function quoteAccount(username: string, host: string): string {
  return `${quoteMysqlString(username)}@${quoteMysqlString(host)}`
}

/**
 * MySQL 合法权限名白名单（静态/动态权限常见项）。
 * 用于校验 GRANT/REVOKE 的 privileges 数组，防止权限名位置被注入。
 */
const ALLOWED_PRIVILEGES = new Set([
  // 静态权限
  'ALL', 'ALL PRIVILEGES',
  'ALTER', 'ALTER ROUTINE',
  'CREATE', 'CREATE ROLE', 'CREATE ROUTINE', 'CREATE TABLESPACE', 'CREATE TEMPORARY TABLES', 'CREATE USER', 'CREATE VIEW',
  'DELETE',
  'DROP', 'DROP ROLE',
  'EVENT',
  'EXECUTE',
  'FILE',
  'GRANT OPTION', // 特殊：实际通过 WITH GRANT OPTION 授予，这里允许通过校验
  'INDEX',
  'INSERT',
  'LOCK TABLES',
  'PROCESS',
  'REFERENCES',
  'RELOAD',
  'REPLICATION CLIENT', 'REPLICATION SLAVE',
  'SELECT',
  'SHOW DATABASES', 'SHOW VIEW',
  'SHUTDOWN',
  'SUPER',
  'TRIGGER',
  'UPDATE',
  'USAGE',
  // 常见动态权限（MySQL 8.0+）
  'APPLICATION_PASSWORD_ADMIN', 'AUDIT_ADMIN', 'BACKUP_ADMIN',
  'BINLOG_ADMIN', 'BINLOG_ENCRYPTION_ADMIN', 'CLONE_ADMIN',
  'CONNECTION_ADMIN', 'ENCRYPTION_KEY_ADMIN', 'FLUSH_OPTIMIZER_COSTS',
  'FLUSH_STATUS', 'FLUSH_TABLES', 'FLUSH_USER_RESOURCES',
  'GROUP_REPLICATION_ADMIN', 'INNODB_REDO_LOG_ARCHIVE',
  'NDB_STORED_USER', 'PERSIST_RO_VARIABLES_ADMIN',
  'REPLICATION_APPLIER', 'REPLICATION_SLAVE_ADMIN',
  'RESOURCE_GROUP_ADMIN', 'RESOURCE_GROUP_USER',
  'ROLE_ADMIN', 'SERVICE_CONNECTION_ADMIN',
  'SESSION_VARIABLES_ADMIN', 'SET_USER_ID',
  'SHOW_ROUTINE', 'SYSTEM_USER', 'SYSTEM_VARIABLES_ADMIN',
  'TABLE_ENCRYPTION_ADMIN', 'XA_RECOVER_ADMIN'
])

/**
 * 校验权限名是否在白名单内。返回过滤后的合法权限数组。
 *
 * 同时允许形如 `db.priv`（列级权限，如 mydb.col1）与纯列名省略库前缀的形式，
 * 但列级权限较为少见，本工具默认仅校验库级/全局级权限名。
 */
export function validatePrivileges(privileges: string[]): string[] {
  const valid: string[] = []
  for (const p of privileges) {
    const name = String(p || '').trim().toUpperCase()
    if (name && ALLOWED_PRIVILEGES.has(name)) {
      valid.push(name)
    }
  }
  return valid
}
