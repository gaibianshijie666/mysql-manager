import { describe, it, expect } from 'vitest'
import { level } from './thresholds'

describe('level()', () => {
  it('normal metric bands (>=, connection)', () => {
    expect(level('connection', 50)).toBe('ok')
    expect(level('connection', 60)).toBe('warn')   // boundary inclusive
    expect(level('connection', 70)).toBe('warn')
    expect(level('connection', 80)).toBe('danger') // boundary inclusive
    expect(level('connection', 95)).toBe('danger')
  })
  it('invert metric bands (<=, bufferPoolHitRate)', () => {
    expect(level('bufferPoolHitRate', 99)).toBe('ok')
    expect(level('bufferPoolHitRate', 97)).toBe('warn')  // boundary inclusive
    expect(level('bufferPoolHitRate', 93)).toBe('warn')
    expect(level('bufferPoolHitRate', 90)).toBe('danger') // boundary inclusive
    expect(level('bufferPoolHitRate', 80)).toBe('danger')
  })
})
