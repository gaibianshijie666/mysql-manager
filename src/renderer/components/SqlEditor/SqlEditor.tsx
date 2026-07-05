import React, { useCallback, useEffect, useRef } from 'react'
import Editor, { OnMount } from '@monaco-editor/react'
import type { editor as MonacoEditor } from 'monaco-editor'
import { useWorkspaceStore } from '../../stores/workspace-store'
import { useQueryStore } from '../../stores/query-store'
import { useUIStore } from '../../stores/ui-store'
import { Play, Paintbrush, StopCircle, Save, FolderOpen, Activity } from 'lucide-react'

interface SqlEditorProps {
  tabId: string
  connectionId: string
  schema?: string
}

// MySQL keywords for auto-completion
const MYSQL_KEYWORDS = [
  'SELECT',
  'FROM',
  'WHERE',
  'INSERT',
  'INTO',
  'VALUES',
  'UPDATE',
  'SET',
  'DELETE',
  'CREATE',
  'ALTER',
  'DROP',
  'TABLE',
  'INDEX',
  'VIEW',
  'DATABASE',
  'SCHEMA',
  'TRIGGER',
  'PROCEDURE',
  'FUNCTION',
  'JOIN',
  'INNER',
  'LEFT',
  'RIGHT',
  'OUTER',
  'CROSS',
  'FULL',
  'ON',
  'AND',
  'OR',
  'NOT',
  'IN',
  'EXISTS',
  'BETWEEN',
  'LIKE',
  'IS',
  'NULL',
  'AS',
  'GROUP',
  'BY',
  'ORDER',
  'HAVING',
  'LIMIT',
  'OFFSET',
  'UNION',
  'ALL',
  'DISTINCT',
  'COUNT',
  'SUM',
  'AVG',
  'MIN',
  'MAX',
  'CASE',
  'WHEN',
  'THEN',
  'ELSE',
  'END',
  'IF',
  'PRIMARY',
  'KEY',
  'FOREIGN',
  'REFERENCES',
  'CONSTRAINT',
  'DEFAULT',
  'AUTO_INCREMENT',
  'NOT NULL',
  'UNIQUE',
  'CHECK',
  'CASCADE',
  'RESTRICT',
  'ENGINE',
  'CHARSET',
  'COLLATE',
  'COMMENT',
  'SHOW',
  'DESCRIBE',
  'EXPLAIN',
  'USE',
  'GRANT',
  'REVOKE',
  'BEGIN',
  'COMMIT',
  'ROLLBACK',
  'TRANSACTION',
  'TRUE',
  'FALSE',
  'ASC',
  'DESC',
  'WITH',
  'RECURSIVE',
  'OVER',
  'PARTITION',
  'ROW_NUMBER',
  'RANK',
  'DENSE_RANK',
  'LEAD',
  'LAG',
  'FIRST_VALUE',
  'LAST_VALUE',
  'CONCAT',
  'SUBSTRING',
  'TRIM',
  'LENGTH',
  'UPPER',
  'LOWER',
  'REPLACE',
  'DATE',
  'TIME',
  'DATETIME',
  'TIMESTAMP',
  'YEAR',
  'INT',
  'BIGINT',
  'SMALLINT',
  'TINYINT',
  'FLOAT',
  'DOUBLE',
  'DECIMAL',
  'NUMERIC',
  'VARCHAR',
  'CHAR',
  'TEXT',
  'BLOB',
  'JSON',
  'BOOLEAN',
  'ENUM',
  'IFNULL',
  'COALESCE',
  'NULLIF',
  'ISNULL',
  'CAST',
  'CONVERT',
  'NOW',
  'CURDATE',
  'CURTIME',
  'DATE_FORMAT',
  'STR_TO_DATE',
  'DATEDIFF',
  'DATE_ADD',
  'DATE_SUB',
  'INTERVAL',
  'ROUND',
  'FLOOR',
  'CEIL',
  'ABS',
  'MOD',
  'POWER',
  'SQRT',
  'SIGN',
  'FORMAT',
  'GROUP_CONCAT'
]

// SQL snippets
const SQL_SNIPPETS: { label: string; insertText: string; detail: string }[] = [
  {
    label: 'SELECT',
    insertText: 'SELECT ${1:columns}\nFROM ${2:table}\nWHERE ${3:condition};',
    detail: 'SELECT statement'
  },
  {
    label: 'SELECT_JOIN',
    insertText:
      'SELECT ${1:a.*}\nFROM ${2:table_a} a\nINNER JOIN ${3:table_b} b ON a.id = b.${4:a_id}\nWHERE ${5:condition};',
    detail: 'SELECT with JOIN'
  },
  {
    label: 'INSERT',
    insertText: 'INSERT INTO ${1:table} (${2:columns})\nVALUES (${3:values});',
    detail: 'INSERT statement'
  },
  {
    label: 'UPDATE',
    insertText: 'UPDATE ${1:table}\nSET ${2:column} = ${3:value}\nWHERE ${4:condition};',
    detail: 'UPDATE statement'
  },
  {
    label: 'DELETE',
    insertText: 'DELETE FROM ${1:table}\nWHERE ${2:condition};',
    detail: 'DELETE statement'
  },
  {
    label: 'CREATE_TABLE',
    insertText: [
      'CREATE TABLE ${1:table_name} (',
      '  \`id\` INT PRIMARY KEY AUTO_INCREMENT,',
      '  \`name\` VARCHAR(255) NOT NULL,',
      '  \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP',
      ');'
    ].join('\n'),
    detail: 'CREATE TABLE'
  }
]

const SqlEditor: React.FC<SqlEditorProps> = ({ tabId, connectionId, schema }) => {
  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null)
  const monacoRef = useRef<any>(null)
  const { getSqlContent, setSqlContent } = useWorkspaceStore()
  const { executeQuery, isExecutingQuery, cancelQuery, runExplain, isExplainingQuery } = useQueryStore()
  const { theme } = useUIStore()

  const isExecuting = isExecutingQuery(tabId)
  const isExplaining = isExplainingQuery(tabId)

  // Register MySQL language and completion provider
  useEffect(() => {
    // MySQL language registration is handled by Monaco's built-in MySQL support
    // But we can customize it
  }, [])

  const handleEditorMount: OnMount = useCallback(
    (editor, monaco) => {
      editorRef.current = editor
      monacoRef.current = monaco

      // Configure MySQL language
      monaco.languages.register({ id: 'mysql' })

      // Monarch tokenizer for MySQL
      monaco.languages.setMonarchTokensProvider('mysql', {
        defaultToken: '',
        tokenPostfix: '.sql',
        ignoreCase: true,

        brackets: [
          { open: '[', close: ']', token: 'delimiter.square' },
          { open: '(', close: ')', token: 'delimiter.parenthesis' }
        ],

        keywords: [
          'SELECT',
          'FROM',
          'WHERE',
          'INSERT',
          'INTO',
          'VALUES',
          'UPDATE',
          'SET',
          'DELETE',
          'CREATE',
          'ALTER',
          'DROP',
          'TABLE',
          'INDEX',
          'VIEW',
          'DATABASE',
          'SCHEMA',
          'TRIGGER',
          'PROCEDURE',
          'FUNCTION',
          'JOIN',
          'INNER',
          'LEFT',
          'RIGHT',
          'OUTER',
          'CROSS',
          'FULL',
          'ON',
          'AND',
          'OR',
          'NOT',
          'IN',
          'EXISTS',
          'BETWEEN',
          'LIKE',
          'IS',
          'NULL',
          'AS',
          'GROUP',
          'BY',
          'ORDER',
          'HAVING',
          'LIMIT',
          'OFFSET',
          'UNION',
          'ALL',
          'DISTINCT',
          'CASE',
          'WHEN',
          'THEN',
          'ELSE',
          'END',
          'IF',
          'WHILE',
          'FOR',
          'LOOP',
          'REPEAT',
          'UNTIL',
          'PRIMARY',
          'KEY',
          'FOREIGN',
          'REFERENCES',
          'CONSTRAINT',
          'DEFAULT',
          'AUTO_INCREMENT',
          'UNIQUE',
          'CHECK',
          'CASCADE',
          'RESTRICT',
          'ENGINE',
          'CHARSET',
          'COLLATE',
          'COMMENT',
          'SHOW',
          'DESCRIBE',
          'EXPLAIN',
          'USE',
          'GRANT',
          'REVOKE',
          'BEGIN',
          'COMMIT',
          'ROLLBACK',
          'TRANSACTION',
          'WITH',
          'RECURSIVE',
          'OVER',
          'PARTITION',
          'INTO',
          'DUPLICATE',
          'UPDATE',
          'REPLACE',
          'RENAME',
          'ADD',
          'COLUMN',
          'MODIFY',
          'CHANGE',
          'AFTER',
          'FIRST',
          'ASC',
          'DESC',
          'TEMPORARY',
          'IF',
          'ELSE',
          'TRUE',
          'FALSE'
        ],

        operators: [
          '=',
          '>',
          '<',
          '!',
          '~',
          '?',
          ':',
          '==',
          '<=',
          '>=',
          '!=',
          '<>',
          '&&',
          '||',
          '++',
          '--',
          '+',
          '-',
          '*',
          '/',
          '&',
          '|',
          '^',
          '%',
          '<<',
          '>>'
        ],

        symbols: /[=><!~?:&|+\-*/^%]+/,
        escapes: /\\(?:[abfnrtv\\"']|x[0-9A-Fa-f]{1,4}|u[0-9A-Fa-f]{4}|U[0-9A-Fa-f]{8})/,
        booleans: ['TRUE', 'FALSE'],

        tokenizer: {
          root: [
            { include: '@comments' },
            { include: '@whitespace' },
            { include: '@numbers' },
            { include: '@strings' },
            { include: '@complexIdentifiers' },
            { include: '@scopes' },
            { include: '@operators' },
            [/@symbols/, { cases: { '@operators': 'operator', '@default': '' } }],
            // Identifiers & keywords
            [
              /[a-zA-Z_]\w*/,
              {
                cases: {
                  '@keywords': 'keyword',
                  '@booleans': 'keyword',
                  '@default': 'identifier'
                }
              }
            ],
            // Backtick-quoted identifiers
            [/`[^`]*`/, 'identifier'],
            // Punctuation
            [/[;,.]/, 'delimiter'],
            [/[()]/, '@brackets'],
            [/[{}]/, '@brackets']
          ],

          whitespace: [[/\s+/, 'white']],

          comments: [
            [/--+.*/, 'comment'],
            [/#+.*/, 'comment'],
            [/\/\*/, { token: 'comment.quote', next: '@comment' }]
          ],

          comment: [
            [/[^*/]+/, 'comment'],
            [/\*\//, { token: 'comment.quote', next: '@pop' }],
            [/./, 'comment']
          ],

          numbers: [
            [/0[xX][0-9a-fA-F]*/, 'number'],
            [/\d+(\.\d+)?([eE][+-]?\d+)?/, 'number']
          ],

          strings: [
            [/'/, { token: 'string', next: '@string' }],
            [/"/, { token: 'string.double', next: '@stringDouble' }]
          ],

          string: [
            [/[^\\']+/, 'string'],
            [/@escapes/, 'string.escape'],
            [/\\./, 'string.escape.invalid'],
            [/'/, { token: 'string', next: '@pop' }]
          ],

          stringDouble: [
            [/[^\\"]+/, 'string.double'],
            [/@escapes/, 'string.escape'],
            [/\\./, 'string.escape.invalid'],
            [/"/, { token: 'string.double', next: '@pop' }]
          ],

          complexIdentifiers: [[/\[/, { token: 'identifier.quote', next: '@bracketIdentifier' }]],

          bracketIdentifier: [
            [/[^\]]+/, 'identifier'],
            [/\]/, { token: 'identifier.quote', next: '@pop' }]
          ],

          scopes: [
            [/BEGIN/, { token: 'keyword.block' }],
            [/END/, { token: 'keyword.block' }]
          ],

          operators: [
            [/AND/, { token: 'keyword.operator' }],
            [/OR/, { token: 'keyword.operator' }],
            [/NOT/, { token: 'keyword.operator' }],
            [/IN/, { token: 'keyword.operator' }],
            [/LIKE/, { token: 'keyword.operator' }],
            [/IS/, { token: 'keyword.operator' }],
            [/BETWEEN/, { token: 'keyword.operator' }],
            [/EXISTS/, { token: 'keyword.operator' }]
          ]
        }
      })

      // Define MySQL theme colors (enhanced)
      monaco.editor.defineTheme('mysql-dark', {
        base: 'vs-dark',
        inherit: true,
        rules: [
          { token: 'keyword', foreground: '569CD6', fontStyle: 'bold' },
          { token: 'keyword.operator', foreground: '569CD6' },
          { token: 'keyword.block', foreground: 'C586C0' },
          { token: 'string', foreground: 'CE9178' },
          { token: 'string.escape', foreground: 'D7BA7D' },
          { token: 'number', foreground: 'B5CEA8' },
          { token: 'comment', foreground: '6A9955', fontStyle: 'italic' },
          { token: 'identifier', foreground: '9CDCFE' },
          { token: 'delimiter', foreground: 'D4D4D4' },
          { token: 'operator', foreground: 'D4D4D4' }
        ],
        colors: {
          'editor.background': '#1E1E1E',
          'editor.foreground': '#D4D4D4',
          'editorLineNumber.foreground': '#858585',
          'editorLineNumber.activeForeground': '#C6C6C6',
          'editor.selectionBackground': '#264F78',
          'editor.lineHighlightBackground': '#2A2D2E',
          'editorCursor.foreground': '#AEAFAD'
        }
      })

      monaco.editor.defineTheme('mysql-light', {
        base: 'vs',
        inherit: true,
        rules: [
          { token: 'keyword', foreground: '0000FF', fontStyle: 'bold' },
          { token: 'keyword.operator', foreground: '0000FF' },
          { token: 'keyword.block', foreground: 'AF00DB' },
          { token: 'string', foreground: 'A31515' },
          { token: 'string.escape', foreground: 'E50000' },
          { token: 'number', foreground: '098658' },
          { token: 'comment', foreground: '008000', fontStyle: 'italic' },
          { token: 'identifier', foreground: '001080' },
          { token: 'delimiter', foreground: '000000' },
          { token: 'operator', foreground: '000000' }
        ],
        colors: {
          'editor.background': '#FFFFFF',
          'editor.foreground': '#000000',
          'editorLineNumber.foreground': '#2B91AF',
          'editorLineNumber.activeForeground': '#000000',
          'editor.selectionBackground': '#ADD6FF',
          'editor.lineHighlightBackground': '#F0F0F0',
          'editorCursor.foreground': '#000000'
        }
      })

      // Set the theme
      monaco.editor.setTheme(theme === 'dark' ? 'mysql-dark' : 'mysql-light')

      // Register auto-completion provider
      monaco.languages.registerCompletionItemProvider('mysql', {
        triggerCharacters: ['.', ' ', '`'],
        provideCompletionItems: (model: any, position: any) => {
          const word = model.getWordUntilPosition(position)
          const range = {
            startLineNumber: position.lineNumber,
            endLineNumber: position.lineNumber,
            startColumn: word.startColumn,
            endColumn: word.endColumn
          }

          const suggestions: any[] = []

          // SQL keywords
          MYSQL_KEYWORDS.forEach((kw) => {
            suggestions.push({
              label: kw,
              kind: monaco.languages.CompletionItemKind.Keyword,
              insertText: kw,
              range,
              detail: 'SQL Keyword',
              sortText: '1_' + kw
            })
          })

          // SQL snippets
          SQL_SNIPPETS.forEach((snippet) => {
            suggestions.push({
              label: snippet.label,
              kind: monaco.languages.CompletionItemKind.Snippet,
              insertText: snippet.insertText,
              insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              range,
              detail: snippet.detail,
              sortText: '0_' + snippet.label
            })
          })

          return { suggestions }
        }
      })

      // Editor settings
      editor.updateOptions({
        fontSize: 14,
        fontFamily: "'JetBrains Mono', 'Cascadia Code', 'Fira Code', 'Consolas', monospace",
        fontLigatures: true,
        lineHeight: 22,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        wordWrap: 'on',
        automaticLayout: true,
        padding: { top: 8, bottom: 8 },
        smoothScrolling: true,
        cursorBlinking: 'smooth',
        cursorSmoothCaretAnimation: 'on',
        renderLineHighlight: 'all',
        bracketPairColorization: { enabled: true },
        suggest: {
          showKeywords: true,
          showSnippets: true
        }
      })

      // Keyboard shortcut: Ctrl+Enter = execute
      editor.addAction({
        id: 'execute-query',
        label: 'Execute Query',
        keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
        run: () => {
          handleExecute()
        }
      })

      // Keyboard shortcut: Ctrl+Shift+F = format
      editor.addAction({
        id: 'format-sql',
        label: 'Format SQL',
        keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyF],
        run: () => {
          handleFormat()
        }
      })

      // Keyboard shortcut: Ctrl+Shift+E = explain
      editor.addAction({
        id: 'explain-query',
        label: 'Explain Query',
        keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyE],
        run: () => {
          handleExplain()
        }
      })

      // Sync content to store on change
      editor.onDidChangeModelContent(() => {
        const value = editor.getValue()
        setSqlContent(tabId, value)
      })

      // Focus editor
      editor.focus()
    },
    [tabId, theme]
  )

  // Update theme when it changes
  useEffect(() => {
    if (monacoRef.current) {
      monacoRef.current.editor.setTheme(theme === 'dark' ? 'mysql-dark' : 'mysql-light')
    }
  }, [theme])

  // 获取要执行的 SQL：有选区用选区，否则取编辑器全文
  const getCurrentSql = useCallback((): string => {
    const editor = editorRef.current
    if (!editor) return ''

    const selection = editor.getSelection()
    let sql = ''
    if (selection && !selection.isEmpty()) {
      sql = editor.getModel()?.getValueInRange(selection) || ''
    } else {
      // Get the current statement (text between semicolons near cursor)
      sql = getSqlContent(tabId)
    }
    return sql.trim()
  }, [tabId, getSqlContent])

  const handleExecute = useCallback(async () => {
    if (!connectionId || isExecuting) return

    const sql = getCurrentSql()
    if (!sql) return

    await executeQuery(tabId, connectionId, sql, schema)
  }, [connectionId, tabId, schema, isExecuting, executeQuery, getCurrentSql])

  const handleExplain = useCallback(async () => {
    if (!connectionId || isExplaining) return

    const sql = getCurrentSql()
    if (!sql) return

    await runExplain(tabId, connectionId, sql)
  }, [connectionId, tabId, isExplaining, runExplain, getCurrentSql])

  const handleFormat = useCallback(async () => {
    const editor = editorRef.current
    if (!editor) return

    const sql = editor.getValue().trim()
    if (!sql) return

    try {
      const api = (window as any).api
      if (!api) return

      const result = await api.query.format(sql)
      if (result.success && result.sql) {
        const fullRange = editor.getModel()?.getFullModelRange()
        if (fullRange) {
          editor.executeEdits('format', [
            {
              range: fullRange,
              text: result.sql
            }
          ])
        }
      }
    } catch (err) {
      console.error('Format error:', err)
    }
  }, [])

  const currentContent = getSqlContent(tabId)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Editor toolbar */}
      <div
        style={{
          height: 36,
          display: 'flex',
          alignItems: 'center',
          padding: '0 8px',
          gap: 4,
          background: 'var(--bg-secondary)',
          borderBottom: '1px solid var(--border-primary)',
          flexShrink: 0
        }}
      >
        <EditorToolbarButton
          icon={<Play size={14} />}
          label={isExecuting ? '执行中...' : '执行'}
          title="执行查询 (Ctrl+Enter)"
          onClick={handleExecute}
          accent
          disabled={isExecuting}
        />

        <EditorToolbarButton
          icon={<StopCircle size={14} />}
          label="停止"
          title="取消正在执行的查询 (KILL QUERY)"
          onClick={() => cancelQuery(tabId)}
          disabled={!isExecuting}
        />

        <EditorToolbarButton
          icon={<Activity size={14} />}
          label={isExplaining ? '分析中...' : '执行计划'}
          title="查看执行计划 (Ctrl+Shift+E)"
          onClick={handleExplain}
          disabled={isExplaining}
        />

        <div
          style={{ width: 1, height: 18, background: 'var(--border-primary)', margin: '0 2px' }}
        />

        <EditorToolbarButton
          icon={<Paintbrush size={14} />}
          label="格式化"
          title="格式化 SQL (Ctrl+Shift+F)"
          onClick={handleFormat}
        />

        <EditorToolbarButton
          icon={<Save size={14} />}
          title="保存 SQL"
          onClick={async () => {
            const content = editorRef.current?.getValue()
            if (!content?.trim()) return
            const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = 'query.sql'
            a.click()
            URL.revokeObjectURL(url)
          }}
        />

        <EditorToolbarButton
          icon={<FolderOpen size={14} />}
          title="打开 SQL 文件"
          onClick={() => {
            const input = document.createElement('input')
            input.type = 'file'
            input.accept = '.sql,.txt'
            input.onchange = () => {
              const file = input.files?.[0]
              if (!file) return
              const reader = new FileReader()
              reader.onload = () => {
                const text = reader.result as string
                const editor = editorRef.current
                if (editor) {
                  const fullRange = editor.getModel()?.getFullModelRange()
                  if (fullRange) {
                    editor.executeEdits('open-file', [{ range: fullRange, text }])
                  }
                }
              }
              reader.readAsText(file)
            }
            input.click()
          }}
        />

        <div style={{ flex: 1 }} />

        {/* Connection info badge */}
        {schema && (
          <div
            style={{
              fontSize: 11,
              padding: '2px 8px',
              borderRadius: 4,
              background: 'var(--accent-light)',
              color: 'var(--accent)',
              fontWeight: 500
            }}
          >
            {schema}
          </div>
        )}
      </div>

      {/* Monaco Editor */}
      <div style={{ flex: 1, overflow: 'hidden' }}>
        <Editor
          height="100%"
          language="mysql"
          value={currentContent}
          theme={theme === 'dark' ? 'mysql-dark' : 'mysql-light'}
          onMount={handleEditorMount}
          loading={
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                color: 'var(--text-tertiary)',
                fontSize: 13
              }}
            >
              加载编辑器...
            </div>
          }
          options={{
            readOnly: isExecuting
          }}
        />
      </div>
    </div>
  )
}

// Editor toolbar button — 使用 CSS 类替代 JS hover
interface EditorToolbarButtonProps {
  icon: React.ReactNode
  label?: string
  title: string
  onClick: () => void
  accent?: boolean
  disabled?: boolean
}

const EditorToolbarButton: React.FC<EditorToolbarButtonProps> = ({
  icon,
  label,
  title,
  onClick,
  accent,
  disabled
}) => (
  <button
    className={`ed-btn ${accent ? 'ed-btn-accent' : ''}`}
    onClick={onClick}
    title={title}
    disabled={disabled}
    style={{ padding: label ? '0 8px' : '0 5px' }}
  >
    {icon}
    {label && <span>{label}</span>}
  </button>
)

export default SqlEditor
