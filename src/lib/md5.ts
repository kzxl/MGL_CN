/**
 * MD5 theo RFC 1321 — MLG auth API nhận `passwordHash = MD5(password)`.
 * Chỉ dùng để tính payload gửi API nội bộ; không dùng cho lưu mật khẩu.
 */
const SHIFT_AMOUNTS = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14,
  20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6,
  10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
]

const SINE_TABLE = Array.from(
  { length: 64 },
  (_, index) => Math.floor(Math.abs(Math.sin(index + 1)) * 0x100000000) >>> 0,
)

function littleEndianHex(word: number): string {
  return (word >>> 0).toString(16).padStart(8, '0').match(/../g)!.reverse().join('')
}

export function md5Hex(value: string): string {
  const bytes = new TextEncoder().encode(value)
  const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64
  const buffer = new Uint8Array(paddedLength)
  buffer.set(bytes)
  buffer[bytes.length] = 0x80

  const view = new DataView(buffer.buffer)
  const bitLength = bytes.length * 8
  view.setUint32(paddedLength - 8, bitLength >>> 0, true)
  view.setUint32(paddedLength - 4, Math.floor(bitLength / 0x100000000), true)

  let stateA = 0x67452301
  let stateB = 0xefcdab89
  let stateC = 0x98badcfe
  let stateD = 0x10325476

  for (let offset = 0; offset < paddedLength; offset += 64) {
    const words = Array.from({ length: 16 }, (_, index) => view.getUint32(offset + index * 4, true))
    let a = stateA
    let b = stateB
    let c = stateC
    let d = stateD

    for (let index = 0; index < 64; index += 1) {
      let f: number
      let g: number
      if (index < 16) {
        f = (b & c) | (~b & d)
        g = index
      } else if (index < 32) {
        f = (d & b) | (~d & c)
        g = (5 * index + 1) % 16
      } else if (index < 48) {
        f = b ^ c ^ d
        g = (3 * index + 5) % 16
      } else {
        f = c ^ (b | ~d)
        g = (7 * index) % 16
      }

      const sum = (a + f + SINE_TABLE[index] + words[g]) >>> 0
      const rotated = ((sum << SHIFT_AMOUNTS[index]) | (sum >>> (32 - SHIFT_AMOUNTS[index]))) >>> 0
      const nextB = (b + rotated) >>> 0

      a = d
      d = c
      c = b
      b = nextB
    }

    stateA = (stateA + a) >>> 0
    stateB = (stateB + b) >>> 0
    stateC = (stateC + c) >>> 0
    stateD = (stateD + d) >>> 0
  }

  return [stateA, stateB, stateC, stateD].map(littleEndianHex).join('')
}
