export interface ParsedInnodb {
  bufferPoolPages: number
  bufferPoolFreePages: number
  bufferPoolHitRate: number
  bufferPoolReads: number
  bufferPoolReadAhead: number
  pendingReads: number
  pendingWrites: number
  rowInserts: number
  rowUpdates: number
  rowDeletes: number
  rowReads: number
  lastDeadlock: string | null
}

/** 解析 SHOW ENGINE INNODB STATUS 文本；字段解析失败回退 0 / null，绝不抛错 */
export function parseInnodbStatus(text: string): ParsedInnodb {
  const m = (re: RegExp): number => {
    const hit = text.match(re)
    return hit ? Number(hit[1]) || 0 : 0
  }
  const hitRateMatch = text.match(/Buffer pool hit rate\s+(\d+)\s*\/\s*1000/)
  const deadlockMatch = text.match(/LATEST DETECTED DEADLOCK\s*\n([\s\S]*?)(?:\n\*\*\*|\nTRANSACTIONS|\n$)/)
  return {
    bufferPoolPages: m(/Buffer pool size\s+(\d+)/),
    bufferPoolFreePages: m(/Free buffers\s+(\d+)/),
    bufferPoolHitRate: hitRateMatch ? Math.round((Number(hitRateMatch[1]) / 1000) * 100) : 0,
    bufferPoolReads: m(/Pages read\s+(\d+)/),
    bufferPoolReadAhead: m(/read ahead\s+(\d+)/),
    pendingReads: m(/pending reads\s+(\d+)/i),
    pendingWrites: m(/pending writes(?:\s+\w+)?\s+(\d+)/i),
    rowInserts: m(/(\d+)\s+rows? inserted/),
    rowUpdates: m(/inserted, (\d+)\s+updated/),
    rowDeletes: m(/updated, (\d+)\s+deleted/),
    rowReads: m(/deleted, (\d+)\s+read/),
    lastDeadlock: deadlockMatch ? deadlockMatch[1].trim() : null
  }
}
