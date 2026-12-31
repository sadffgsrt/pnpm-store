/**
 * Minimal MessagePack decoder with msgpackr record extension support.
 *
 * pnpm 11 stores package index entries in `package_index(key TEXT, data BLOB)`
 * where `data` is encoded by msgpackr `new Packr({ useRecords: true, moreTypes: true })`.
 * Record structures are registered by `0xd4 0x72 <id>` (fixext16, type 114) or
 * `0xd5 0x72 <id> <highByte>` (ext16) and referenced later by a single byte token
 * in the 0x40..0x7f range (or the two-byte form).
 *
 * This decoder only handles what pnpm writes into the index: maps, arrays,
 * strings, integers, floats, booleans, null, binary and record definitions.
 */

class Decoder {
  constructor(buffer) {
    this.buf = buffer
    this.pos = 0
    this.structures = new Map()
  }

  read() {
    if (this.pos >= this.buf.length) throw new Error('msgpack: unexpected end of buffer')
    const token = this.buf[this.pos++]

    if (token < 0x80) {
      // positive fixint 0..63, or a record reference token 64..127 once the
      // structure has been registered by a preceding record definition.
      if (token >= 0x40 && this.structures.has(token)) {
        return this.readRecord(token)
      }
      return token
    }
    if (token < 0x90) {
      // fixmap
      return this.readMap(token & 0x0f)
    }
    if (token < 0xa0) {
      // fixarray
      return this.readArray(token & 0x0f)
    }
    if (token < 0xc0) {
      // fixstr
      return this.readString(token & 0x1f)
    }
    if (token >= 0xe0) {
      // negative fixint
      return token - 0x100
    }

    switch (token) {
      case 0xc0: return null
      case 0xc2: return false
      case 0xc3: return true
      case 0xc4: return this.readBin(this.buf[this.pos++])
      case 0xc5: { const n = this.u16(); return this.readBin(n) }
      case 0xc6: { const n = this.u32(); return this.readBin(n) }
      case 0xc7: { const n = this.buf[this.pos++]; return this.readExt(n) }
      case 0xc8: { const n = this.u16(); return this.readExt(n) }
      case 0xc9: { const n = this.u32(); return this.readExt(n) }
      case 0xca: { const v = this.buf.readFloatBE(this.pos); this.pos += 4; return v }
      case 0xcb: { const v = this.buf.readDoubleBE(this.pos); this.pos += 8; return v }
      case 0xcc: return this.buf[this.pos++]
      case 0xcd: { const v = this.u16(); return v }
      case 0xce: { const v = this.u32(); return v }
      case 0xcf: { const v = this.u64(); return v }
      case 0xd0: { const v = this.buf.readInt8(this.pos); this.pos += 1; return v }
      case 0xd1: { const v = this.buf.readInt16BE(this.pos); this.pos += 2; return v }
      case 0xd2: { const v = this.buf.readInt32BE(this.pos); this.pos += 4; return v }
      case 0xd3: { const v = this.i64(); return v }
      case 0xd4: return this.readFixExt(1)
      case 0xd5: return this.readFixExt(2)
      case 0xd6: return this.readFixExt(4)
      case 0xd7: return this.readFixExt(8)
      case 0xd8: return this.readFixExt(16)
      case 0xd9: { const n = this.buf[this.pos++]; return this.readString(n) }
      case 0xda: { const n = this.u16(); return this.readString(n) }
      case 0xdb: { const n = this.u32(); return this.readString(n) }
      case 0xdc: { const n = this.u16(); return this.readArray(n) }
      case 0xdd: { const n = this.u32(); return this.readArray(n) }
      case 0xde: { const n = this.u16(); return this.readMap(n) }
      case 0xdf: { const n = this.u32(); return this.readMap(n) }
      default:
        throw new Error(`msgpack: unsupported token 0x${token.toString(16)} at ${this.pos - 1}`)
    }
  }

  u16() { const v = this.buf.readUInt16BE(this.pos); this.pos += 2; return v }
  u32() { const v = this.buf.readUInt32BE(this.pos); this.pos += 4; return v }
  u64() {
    const hi = this.buf.readUInt32BE(this.pos)
    const lo = this.buf.readUInt32BE(this.pos + 4)
    this.pos += 8
    const v = hi * 4294967296 + lo
    return Number.isSafeInteger(v) ? v : String(v)
  }
  i64() {
    const hi = this.buf.readInt32BE(this.pos)
    const lo = this.buf.readUInt32BE(this.pos + 4)
    this.pos += 8
    const v = hi * 4294967296 + lo
    return Number.isSafeInteger(v) ? v : String(v)
  }

  readString(len) {
    const s = this.buf.toString('utf8', this.pos, this.pos + len)
    this.pos += len
    return s
  }

  readBin(len) {
    const b = Buffer.from(this.buf.subarray(this.pos, this.pos + len))
    this.pos += len
    return b
  }

  readExt(len) {
    const type = this.buf[this.pos++]
    const start = this.pos
    this.pos += len
    if (type === 0x72) {
      return this.readRecordDef(start)
    }
    // Unknown extension: return raw bytes so callers can inspect.
    return Buffer.from(this.buf.subarray(start, start + len))
  }

  /**
   * fixext with a 1-byte length prefix (fixext1/2/4/8/16): type byte then
   * payload. msgpackr writes record definitions as `0xd4 0x72 <id> <keys...>`
   * where the record id is the fixext1 payload byte and the keys follow in the
   * same stream (not bounded by the ext length).
   */
  readFixExt(len) {
    const type = this.buf[this.pos++]
    if (type === 0x72) {
      const recordId = this.buf[this.pos++]
      const keys = this.read()
      if (!Array.isArray(keys)) throw new Error('msgpack: record keys are not an array')
      this.structures.set(recordId, keys)
      return this.readRecord(recordId)
    }
    const start = this.pos
    this.pos += len
    return Buffer.from(this.buf.subarray(start, start + len))
  }

  readRecordDef(start) {
    // used by variable-length ext types carrying type 0x72 (not written by pnpm)
    const recordId = this.buf[start]
    const keys = this.readFrom(start + 1)
    if (!Array.isArray(keys)) throw new Error('msgpack: record keys are not an array')
    this.structures.set(recordId, keys)
    return this.readRecord(recordId)
  }

  readFrom(pos) {
    const saved = this.pos
    this.pos = pos
    const value = this.read()
    this.pos = saved
    return value
  }

  readRecord(recordId) {
    const keys = this.structures.get(recordId)
    if (!keys) throw new Error(`msgpack: unknown record ${recordId}`)
    const obj = {}
    for (const key of keys) {
      obj[key] = this.read()
    }
    return obj
  }

  readMap(len) {
    const obj = {}
    for (let i = 0; i < len; i++) {
      const key = this.read()
      obj[typeof key === 'string' ? key : String(key)] = this.read()
    }
    return obj
  }

  readArray(len) {
    const arr = new Array(len)
    for (let i = 0; i < len; i++) arr[i] = this.read()
    return arr
  }
}

/**
 * Decode one msgpack buffer written by pnpm's store index.
 * @param {Buffer} buffer
 */
export function decodeMsgpack(buffer) {
  const d = new Decoder(buffer)
  return d.read()
}

/**
 * Decode a pnpm package_index row into `{ files, name, version, ... }`.
 * `files` entries carry `{ digest, size, mode, checkedAt }` where digest is
 * the sha512 hex digest used to locate the file under `files/<2>/<rest>`.
 */
export function decodePackageIndex(buffer) {
  const value = decodeMsgpack(buffer)
  if (!value || typeof value !== 'object') {
    throw new Error('package_index data is not an object')
  }
  return value
}
