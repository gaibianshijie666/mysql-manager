import { describe, it, expect } from 'vitest'
import { encrypt, decrypt } from './crypto'

describe('encrypt / decrypt 往返', () => {
  it('加解密往返一致', () => {
    const cases = [
      'P@ssw0rd!',
      '简单的中文密码',
      '123456',
      '',
      'a'.repeat(1000), // 长文本
      'emoji 🔑 & symbols <>"\'&'
    ]
    for (const plain of cases) {
      expect(decrypt(encrypt(plain))).toBe(plain)
    }
  })

  it('每次加密产生不同密文（IV 随机）', () => {
    const a = encrypt('same-password')
    const b = encrypt('same-password')
    expect(a).not.toBe(b) // IV 随机导致密文不同
    expect(decrypt(a)).toBe('same-password')
    expect(decrypt(b)).toBe('same-password')
  })
})

describe('密文格式', () => {
  it('形如 iv:tag:cipherhex 三段', () => {
    const ct = encrypt('hello')
    const parts = ct.split(':')
    expect(parts).toHaveLength(3)
    // IV=16 字节 → hex 32 字符；TAG=16 字节 → hex 32 字符
    expect(parts[0]).toMatch(/^[0-9a-f]{32}$/)
    expect(parts[1]).toMatch(/^[0-9a-f]{32}$/)
    expect(parts[2].length).toBeGreaterThan(0)
  })
})

describe('认证失败（GCM 完整性保护）', () => {
  it('篡改 IV → 解密抛错', () => {
    const ct = encrypt('secret')
    const [iv, tag, data] = ct.split(':')
    // 翻转 IV 第一个字符
    const tamperedIv = (iv[0] === '0' ? '1' : '0') + iv.slice(1)
    expect(() => decrypt(`${tamperedIv}:${tag}:${data}`)).toThrow()
  })

  it('篡改 TAG → 解密抛错', () => {
    const ct = encrypt('secret')
    const [iv, tag, data] = ct.split(':')
    const tamperedTag = (tag[0] === '0' ? '1' : '0') + tag.slice(1)
    expect(() => decrypt(`${iv}:${tamperedTag}:${data}`)).toThrow()
  })

  it('篡改密文内容 → 解密抛错', () => {
    const ct = encrypt('secret')
    const [iv, tag, data] = ct.split(':')
    const tamperedData = (data[0] === '0' ? '1' : '0') + data.slice(1)
    expect(() => decrypt(`${iv}:${tag}:${tamperedData}`)).toThrow()
  })

  it('截断密文 → 解密抛错', () => {
    const ct = encrypt('secret')
    expect(() => decrypt(ct.slice(0, -2))).toThrow()
  })
})

describe('格式校验', () => {
  it('非三段格式抛 Invalid encrypted format', () => {
    expect(() => decrypt('only-one-part')).toThrow('Invalid encrypted format')
    expect(() => decrypt('a:b')).toThrow('Invalid encrypted format')
    expect(() => decrypt('a:b:c:d')).toThrow('Invalid encrypted format')
  })
})

describe('不同明文产生不同密文', () => {
  it('两段不同明文的密文不同', () => {
    expect(encrypt('alpha')).not.toBe(encrypt('beta'))
  })
})
