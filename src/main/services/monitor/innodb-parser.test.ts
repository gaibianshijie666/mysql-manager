import { describe, it, expect } from 'vitest'
import { parseInnodbStatus } from './innodb-parser'

const SAMPLE = `
=====================================
BUFFER POOL AND LRU MEMORY
=====================================
Buffer pool size   8191
Free buffers       1024
Pending reads      5
Pending writes LRU 2, flush list 1, single page 0
Pages read 9876, created 321, written 6543
Pages read ahead 42
Buffer pool hit rate 985 / 1000
-------------------------------------
ROW OPERATIONS
100 rows inserted, 200 updated, 50 deleted, 9999 read
=====================================
LATEST DETECTED DEADLOCK
*** (1) TRANSACTION: UPDATE accounts SET balance = balance - 10 WHERE id = 1
*** (2) TRANSACTION: UPDATE accounts SET balance = balance + 10 WHERE id = 2
TRANSACTIONS
`

describe('parseInnodbStatus', () => {
  it('parses buffer pool / pending / row ops', () => {
    const r = parseInnodbStatus(SAMPLE)
    expect(r.bufferPoolPages).toBe(8191)
    expect(r.bufferPoolFreePages).toBe(1024)
    expect(r.bufferPoolHitRate).toBe(99) // round(985/1000*100)
    expect(r.bufferPoolReads).toBe(9876)
    expect(r.bufferPoolReadAhead).toBe(42)
    expect(r.pendingReads).toBe(5)
    expect(r.pendingWrites).toBe(2)
    expect(r.rowInserts).toBe(100)
    expect(r.rowUpdates).toBe(200)
    expect(r.rowDeletes).toBe(50)
    expect(r.rowReads).toBe(9999)
  })
  it('captures deadlock block up to next section', () => {
    const r = parseInnodbStatus(SAMPLE)
    expect(r.lastDeadlock).toBeTruthy()
    expect(r.lastDeadlock).toContain('TRANSACTION')
    expect(r.lastDeadlock).not.toContain('TRANSACTIONS')
  })
  it('returns null deadlock when absent', () => {
    expect(parseInnodbStatus('Buffer pool size 100\n').lastDeadlock).toBeNull()
  })
  it('never throws on empty input', () => {
    const r = parseInnodbStatus('')
    expect(r.bufferPoolPages).toBe(0)
    expect(r.lastDeadlock).toBeNull()
  })
})
