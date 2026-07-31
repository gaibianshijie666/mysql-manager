import { describe, it, expect } from 'vitest'
import {
  escapeMysqlString,
  quoteMysqlString,
  quoteIdent,
  quoteAccount,
  validatePrivileges
} from './mysql-escape'

describe('escapeMysqlString — 字符串字面量转义', () => {
  it('单引号转义为两个单引号', () => {
    expect(escapeMysqlString("o'brien")).toBe("o''brien")
    expect(escapeMysqlString("' OR '1'='1")).toBe("'' OR ''1''=''1")
  })
  it('反斜杠转义为双反斜杠（反斜杠必须在单引号前转义）', () => {
    expect(escapeMysqlString('a\\b')).toBe('a\\\\b')
    expect(escapeMysqlString("a\\'b")).toBe("a\\\\''b")
  })
  it('NUL 字符转义', () => {
    expect(escapeMysqlString('a\x00b')).toBe('a\\0b')
  })
  it('无特殊字符的原样返回', () => {
    expect(escapeMysqlString('normal_user')).toBe('normal_user')
    expect(escapeMysqlString('root')).toBe('root')
  })
  it('null/undefined 返回空串', () => {
    expect(escapeMysqlString(null as any)).toBe('')
    expect(escapeMysqlString(undefined as any)).toBe('')
  })
})

describe('quoteMysqlString — 单引号包裹', () => {
  it('普通值加单引号', () => {
    expect(quoteMysqlString('root')).toBe("'root'")
  })
  it('含单引号转义后包裹', () => {
    expect(quoteMysqlString("o'brien")).toBe("'o''brien'")
  })
  it('注入 payload 被困在字符串内', () => {
    // 经典注入：用户名输入 a' -- 试图注释掉后续
    const payload = "admin' -- "
    expect(quoteMysqlString(payload)).toBe("'admin'' -- '")
    // 转义后整体仍是单个字符串字面量，不会逃逸
  })
})

describe('quoteIdent — 反引号标识符', () => {
  it('普通标识符加反引号', () => {
    expect(quoteIdent('users')).toBe('`users`')
  })
  it('标识符内的反引号转义为双反引号', () => {
    expect(quoteIdent('o`db')).toBe('`o``db`')
  })
  it('库名.表名组合', () => {
    expect(`${quoteIdent('shop')}.${quoteIdent('orders')}`).toBe('`shop`.`orders`')
  })
})

describe('quoteAccount — 账号名引用', () => {
  it('正常账号名', () => {
    expect(quoteAccount('root', 'localhost')).toBe("'root'@'localhost'")
  })
  it('含特殊字符的账号名不逃逸', () => {
    expect(quoteAccount("a'b", "h'o")).toBe("'a''b'@'h''o'")
  })
  it('注入 payload 被困住', () => {
    // 试图构造额外的 @'host' 来扩大账号范围
    const payload = "admin'@'evil"
    expect(quoteAccount(payload, '%')).toBe("'admin''@''evil'@'%'")
  })
})

describe('validatePrivileges — 权限白名单', () => {
  it('合法权限通过（自动大写）', () => {
    expect(validatePrivileges(['select', 'insert', 'UPDATE'])).toEqual(['SELECT', 'INSERT', 'UPDATE'])
  })
  it('过滤非法权限名（防注入）', () => {
    const malicious = ['SELECT', "SELECT ON *.* TO evil'@'%", 'ALL; DROP USER x']
    expect(validatePrivileges(malicious)).toEqual(['SELECT'])
  })
  it('ALL / ALL PRIVILEGES 均允许', () => {
    expect(validatePrivileges(['ALL'])).toEqual(['ALL'])
    expect(validatePrivileges(['all privileges'])).toEqual(['ALL PRIVILEGES'])
  })
  it('空输入返回空数组', () => {
    expect(validatePrivileges([])).toEqual([])
    expect(validatePrivileges(['', '  ', null as any])).toEqual([])
  })
  it('GRANT OPTION 在白名单内', () => {
    expect(validatePrivileges(['GRANT OPTION'])).toEqual(['GRANT OPTION'])
  })
})
