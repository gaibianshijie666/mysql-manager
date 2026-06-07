import type { ToolDefinition } from '../llm.service'

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'execute_sql',
      description:
        '执行 SQL 语句并返回结果。用于查询数据、获取执行计划等。仅用于 SELECT/SHOW/EXPLAIN/DESCRIBE 等只读操作。',
      parameters: {
        type: 'object',
        properties: {
          sql: { type: 'string', description: '要执行的 SQL 语句' },
          purpose: { type: 'string', description: '执行此 SQL 的目的说明' }
        },
        required: ['sql', 'purpose']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'generate_write_sql',
      description:
        '生成需要用户确认的写操作 SQL（INSERT/UPDATE/DELETE/ALTER/DROP 等）。',
      parameters: {
        type: 'object',
        properties: {
          sql: { type: 'string', description: '写操作 SQL' },
          explanation: { type: 'string', description: '向用户解释这个 SQL 会做什么' },
          estimated_rows: { type: 'number', description: '预估影响行数' }
        },
        required: ['sql', 'explanation']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_schema',
      description: '获取当前数据库的表结构信息。',
      parameters: {
        type: 'object',
        properties: {
          table_name: { type: 'string', description: '指定表名。不传则获取所有表概要。' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'analyze_query_plan',
      description: '分析 SQL 的执行计划（EXPLAIN）。',
      parameters: {
        type: 'object',
        properties: {
          sql: { type: 'string', description: '需要分析的 SQL' }
        },
        required: ['sql']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'run_inspection',
      description: '对当前数据库执行健康巡检。',
      parameters: {
        type: 'object',
        properties: {
          categories: {
            type: 'array',
            items: { type: 'string' },
            description:
              '检查类别: connections, slow_queries, disk_usage, cache, unused_indexes, redundant_indexes, deadlocks'
          }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'analyze_table_data',
      description: '分析指定表的数据分布、质量、异常和趋势。',
      parameters: {
        type: 'object',
        properties: {
          table_name: { type: 'string', description: '要分析的表名' }
        },
        required: ['table_name']
      }
    }
  }
]
