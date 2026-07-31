import { describe, it, expect } from 'vitest'
import { tableService } from './table.service'
import type { TableDefinition } from '../../shared/types'

/** 构造最小可用的表定义骨架 */
function baseDef(over: Partial<TableDefinition> = {}): TableDefinition {
  return {
    schema: 'shop',
    name: 'users',
    columns: [{ name: 'id', type: 'bigint', nullable: false, isAutoIncrement: true, comment: '' }],
    indexes: [],
    foreignKeys: [],
    ...over
  }
}

describe('generateDdl — 列定义', () => {
  it('基础列：类型 / NOT NULL / NULL / AUTO_INCREMENT', () => {
    const ddl = tableService.generateDdl(
      baseDef({
        columns: [
          { name: 'id', type: 'bigint', nullable: false, isAutoIncrement: true, comment: '' },
          { name: 'name', type: 'varchar', length: 50, nullable: false, isAutoIncrement: false, comment: '' },
          { name: 'remark', type: 'text', nullable: true, isAutoIncrement: false, comment: '' }
        ]
      })
    )
    expect(ddl).toContain('`id` BIGINT NOT NULL AUTO_INCREMENT')
    expect(ddl).toContain('`name` VARCHAR(50) NOT NULL')
    expect(ddl).toContain('`remark` TEXT NULL')
  })

  it('DEFAULT CURRENT_TIMESTAMP / DEFAULT NULL / 字符串默认值', () => {
    const ddl = tableService.generateDdl(
      baseDef({
        columns: [
          { name: 'created_at', type: 'datetime', nullable: false, defaultValue: 'CURRENT_TIMESTAMP', isAutoIncrement: false, comment: '' },
          { name: 'deleted_at', type: 'datetime', nullable: true, defaultValue: 'NULL', isAutoIncrement: false, comment: '' },
          { name: 'role', type: 'varchar', length: 20, nullable: false, defaultValue: 'user', isAutoIncrement: false, comment: '' }
        ]
      })
    )
    expect(ddl).toContain('`created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP')
    expect(ddl).toContain('`deleted_at` DATETIME NULL DEFAULT NULL')
    expect(ddl).toContain("`role` VARCHAR(20) NOT NULL DEFAULT 'user'")
  })

  it('字符串默认值含单引号会被转义（防注入）', () => {
    const ddl = tableService.generateDdl(
      baseDef({
        columns: [
          { name: 'note', type: 'varchar', length: 50, nullable: false, defaultValue: "it's ok", isAutoIncrement: false, comment: '' }
        ]
      })
    )
    expect(ddl).toContain("DEFAULT 'it\\'s ok'")
  })

  it('ON UPDATE 与 COMMENT', () => {
    const ddl = tableService.generateDdl(
      baseDef({
        columns: [
          { name: 'updated_at', type: 'datetime', nullable: false, defaultValue: 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP', isAutoIncrement: false, comment: '更新时间' }
        ]
      })
    )
    expect(ddl).toContain('ON UPDATE CURRENT_TIMESTAMP')
    expect(ddl).toContain("COMMENT '更新时间'")
  })
})

describe('generateDdl — 类型渲染', () => {
  it('VARCHAR(length) / DECIMAL(length,decimals)', () => {
    const ddl = tableService.generateDdl(
      baseDef({
        columns: [
          { name: 'a', type: 'varchar', length: 255, nullable: true, isAutoIncrement: false, comment: '' },
          { name: 'b', type: 'decimal', length: 10, decimals: 2, nullable: true, isAutoIncrement: false, comment: '' }
        ]
      })
    )
    expect(ddl).toContain('`a` VARCHAR(255) NULL')
    expect(ddl).toContain('`b` DECIMAL(10,2) NULL')
  })

  it('ENUM / SET 值列表，且值内单引号转义', () => {
    const ddl = tableService.generateDdl(
      baseDef({
        columns: [
          { name: 'status', type: 'enum', enumValues: ['active', 'inactive'], nullable: false, isAutoIncrement: false, comment: '' },
          { name: 'tags', type: 'set', enumValues: ["a'b", 'c'], nullable: true, isAutoIncrement: false, comment: '' }
        ]
      })
    )
    expect(ddl).toContain("`status` ENUM('active','inactive') NOT NULL")
    expect(ddl).toContain("`tags` SET('a\\'b','c') NULL")
  })

  it('无 length 的类型（text / int）原样输出', () => {
    const ddl = tableService.generateDdl(
      baseDef({
        columns: [
          { name: 'a', type: 'text', nullable: true, isAutoIncrement: false, comment: '' },
          { name: 'b', type: 'int', nullable: true, isAutoIncrement: false, comment: '' }
        ]
      })
    )
    expect(ddl).toContain('`a` TEXT NULL')
    expect(ddl).toContain('`b` INT NULL')
  })
})

describe('generateDdl — 约束', () => {
  it('主键（含多列组合）', () => {
    const ddl = tableService.generateDdl(
      baseDef({
        primaryKey: { columns: ['user_id', 'role_id'] }
      })
    )
    expect(ddl).toContain('PRIMARY KEY (`user_id`, `role_id`)')
  })

  it('普通索引与唯一索引', () => {
    const ddl = tableService.generateDdl(
      baseDef({
        indexes: [
          { name: 'idx_name', columns: ['name', 'age'], isUnique: false, type: 'BTREE' },
          { name: 'uk_email', columns: ['email'], isUnique: true, type: 'BTREE' }
        ]
      })
    )
    expect(ddl).toContain('KEY `idx_name` (`name`, `age`)')
    expect(ddl).toContain('UNIQUE KEY `uk_email` (`email`)')
  })

  it('外键含 ON DELETE / ON UPDATE', () => {
    const ddl = tableService.generateDdl(
      baseDef({
        foreignKeys: [
          {
            name: 'fk_order_user',
            columns: ['user_id'],
            refTable: 'users',
            refColumns: ['id'],
            onDelete: 'CASCADE',
            onUpdate: 'RESTRICT'
          }
        ]
      })
    )
    expect(ddl).toContain('CONSTRAINT `fk_order_user` FOREIGN KEY (`user_id`)')
    expect(ddl).toContain('REFERENCES `shop`.`users` (`id`)')
    expect(ddl).toContain('ON DELETE CASCADE ON UPDATE RESTRICT')
  })
})

describe('generateDdl — 表后缀', () => {
  it('ENGINE / CHARSET / COLLATE / COMMENT', () => {
    const ddl = tableService.generateDdl(
      baseDef({
        engine: 'InnoDB',
        charset: 'utf8mb4',
        collation: 'utf8mb4_unicode_ci',
        comment: '用户主表'
      })
    )
    expect(ddl).toContain('ENGINE = InnoDB')
    expect(ddl).toContain('DEFAULT CHARSET = utf8mb4')
    expect(ddl).toContain('COLLATE = utf8mb4_unicode_ci')
    expect(ddl).toContain("COMMENT = '用户主表'")
  })

  it('comment 内单引号转义', () => {
    const ddl = tableService.generateDdl(
      baseDef({ comment: "it's a test" })
    )
    expect(ddl).toContain("COMMENT = 'it\\'s a test'")
  })

  it('不指定表后缀时不输出 ENGINE/CHARSET', () => {
    const ddl = tableService.generateDdl(baseDef())
    expect(ddl).not.toContain('ENGINE')
    expect(ddl).not.toContain('CHARSET')
  })
})

describe('generateDdl — 表名引用', () => {
  it('`schema`.`name` 格式', () => {
    const ddl = tableService.generateDdl(baseDef({ schema: 'shop', name: 'orders' }))
    expect(ddl).toContain('CREATE TABLE `shop`.`orders`')
  })
})
