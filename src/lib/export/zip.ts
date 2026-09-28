import "server-only";

/**
 * A minimal streaming ZIP writer.
 *
 * Export is the promise that this archive is the family's and not ours, so it
 * shouldn't rest on a dependency that might go unmaintained. Everything here
 * is the ZIP format as specified and nothing else: entries are stored, never
 * compressed — photos and videos are already compressed, so deflating them
 * costs CPU and saves nothing — and ZIP64 records are written when an archive
 * or a file passes 4GB, which a few years of video will.
 *
 * Entries are yielded one at a time and never all held in memory, so an
 * eighteen-year archive exports in constant memory.
 */

export type ZipEntry = {
  /** Path inside the archive, using forward slashes. */
  path: string;
  /** The bytes, or null to skip the entry (a file missing from storage). */
  body: () => Promise<Uint8Array | null>;
  modified?: Date;
};

const ZIP64_THRESHOLD = 0xffffffff;

export function createZipStream(entries: AsyncIterable<ZipEntry> | Iterable<ZipEntry>): ReadableStream<Uint8Array> {
  const iterator =
    Symbol.asyncIterator in entries
      ? (entries as AsyncIterable<ZipEntry>)[Symbol.asyncIterator]()
      : toAsync((entries as Iterable<ZipEntry>)[Symbol.iterator]());

  type Written = {
    nameBytes: Uint8Array;
    crc: number;
    size: number;
    offset: number;
    modified: Date;
  };

  const written: Written[] = [];
  let offset = 0;
  let finished = false;

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (finished) return;

      const next = await iterator.next();

      if (!next.done) {
        const entry = next.value;
        const body = await entry.body();
        if (!body) return; // Nothing to write; the next pull takes the next entry.

        const nameBytes = new TextEncoder().encode(entry.path);
        const modified = entry.modified ?? new Date();
        const crc = crc32(body);

        const header = localFileHeader({ nameBytes, crc, size: body.byteLength, modified });
        controller.enqueue(header);
        controller.enqueue(body);

        written.push({ nameBytes, crc, size: body.byteLength, offset, modified });
        offset += header.byteLength + body.byteLength;
        return;
      }

      // Central directory, then the end records.
      const directoryOffset = offset;
      let directorySize = 0;

      for (const file of written) {
        const record = centralDirectoryRecord(file);
        controller.enqueue(record);
        directorySize += record.byteLength;
      }

      controller.enqueue(endRecords(written.length, directorySize, directoryOffset));
      finished = true;
      controller.close();
    },
  });
}

// ─── Records ───────────────────────────────────────────────────────────────

function localFileHeader(file: { nameBytes: Uint8Array; crc: number; size: number; modified: Date }): Uint8Array {
  const zip64 = file.size >= ZIP64_THRESHOLD;
  const extraLength = zip64 ? 20 : 0;

  const buffer = new Uint8Array(30 + file.nameBytes.byteLength + extraLength);
  const view = new DataView(buffer.buffer);
  const { time, date } = dosDateTime(file.modified);

  view.setUint32(0, 0x04034b50, true); // signature
  view.setUint16(4, zip64 ? 45 : 20, true); // version needed
  view.setUint16(6, 0x0800, true); // UTF-8 names
  view.setUint16(8, 0, true); // stored
  view.setUint16(10, time, true);
  view.setUint16(12, date, true);
  view.setUint32(14, file.crc, true);
  view.setUint32(18, zip64 ? ZIP64_THRESHOLD : file.size, true);
  view.setUint32(22, zip64 ? ZIP64_THRESHOLD : file.size, true);
  view.setUint16(26, file.nameBytes.byteLength, true);
  view.setUint16(28, extraLength, true);

  buffer.set(file.nameBytes, 30);

  if (zip64) {
    const extraAt = 30 + file.nameBytes.byteLength;
    view.setUint16(extraAt, 0x0001, true);
    view.setUint16(extraAt + 2, 16, true);
    view.setBigUint64(extraAt + 4, BigInt(file.size), true);
    view.setBigUint64(extraAt + 12, BigInt(file.size), true);
  }

  return buffer;
}

function centralDirectoryRecord(file: {
  nameBytes: Uint8Array;
  crc: number;
  size: number;
  offset: number;
  modified: Date;
}): Uint8Array {
  const needsSize = file.size >= ZIP64_THRESHOLD;
  const needsOffset = file.offset >= ZIP64_THRESHOLD;
  const zip64 = needsSize || needsOffset;
  const extraLength = zip64 ? 4 + (needsSize ? 16 : 0) + (needsOffset ? 8 : 0) : 0;

  const buffer = new Uint8Array(46 + file.nameBytes.byteLength + extraLength);
  const view = new DataView(buffer.buffer);
  const { time, date } = dosDateTime(file.modified);

  view.setUint32(0, 0x02014b50, true);
  view.setUint16(4, 45, true); // version made by
  view.setUint16(6, zip64 ? 45 : 20, true); // version needed
  view.setUint16(8, 0x0800, true);
  view.setUint16(10, 0, true);
  view.setUint16(12, time, true);
  view.setUint16(14, date, true);
  view.setUint32(16, file.crc, true);
  view.setUint32(20, needsSize ? ZIP64_THRESHOLD : file.size, true);
  view.setUint32(24, needsSize ? ZIP64_THRESHOLD : file.size, true);
  view.setUint16(28, file.nameBytes.byteLength, true);
  view.setUint16(30, extraLength, true);
  view.setUint16(32, 0, true); // comment length
  view.setUint16(34, 0, true); // disk number
  view.setUint16(36, 0, true); // internal attributes
  view.setUint32(38, 0, true); // external attributes
  view.setUint32(42, needsOffset ? ZIP64_THRESHOLD : file.offset, true);

  buffer.set(file.nameBytes, 46);

  if (zip64) {
    let at = 46 + file.nameBytes.byteLength;
    view.setUint16(at, 0x0001, true);
    view.setUint16(at + 2, extraLength - 4, true);
    at += 4;
    if (needsSize) {
      view.setBigUint64(at, BigInt(file.size), true);
      view.setBigUint64(at + 8, BigInt(file.size), true);
      at += 16;
    }
    if (needsOffset) view.setBigUint64(at, BigInt(file.offset), true);
  }

  return buffer;
}

function endRecords(count: number, directorySize: number, directoryOffset: number): Uint8Array {
  const zip64 = count >= 0xffff || directorySize >= ZIP64_THRESHOLD || directoryOffset >= ZIP64_THRESHOLD;
  const buffer = new Uint8Array(zip64 ? 56 + 20 + 22 : 22);
  const view = new DataView(buffer.buffer);
  let at = 0;

  if (zip64) {
    view.setUint32(at, 0x06064b50, true);
    view.setBigUint64(at + 4, BigInt(44), true); // size of this record minus 12
    view.setUint16(at + 12, 45, true);
    view.setUint16(at + 14, 45, true);
    view.setUint32(at + 16, 0, true);
    view.setUint32(at + 20, 0, true);
    view.setBigUint64(at + 24, BigInt(count), true);
    view.setBigUint64(at + 32, BigInt(count), true);
    view.setBigUint64(at + 40, BigInt(directorySize), true);
    view.setBigUint64(at + 48, BigInt(directoryOffset), true);
    at += 56;

    view.setUint32(at, 0x07064b50, true);
    view.setUint32(at + 4, 0, true);
    view.setBigUint64(at + 8, BigInt(directoryOffset + directorySize), true);
    view.setUint32(at + 16, 1, true);
    at += 20;
  }

  view.setUint32(at, 0x06054b50, true);
  view.setUint16(at + 4, 0, true);
  view.setUint16(at + 6, 0, true);
  view.setUint16(at + 8, zip64 ? 0xffff : count, true);
  view.setUint16(at + 10, zip64 ? 0xffff : count, true);
  view.setUint32(at + 12, zip64 ? ZIP64_THRESHOLD : directorySize, true);
  view.setUint32(at + 16, zip64 ? ZIP64_THRESHOLD : directoryOffset, true);
  view.setUint16(at + 20, 0, true);

  return buffer;
}

/** ZIP stores time the way MS-DOS did in 1980, and every reader still expects it. */
function dosDateTime(value: Date): { time: number; date: number } {
  const year = Math.max(1980, value.getFullYear());
  return {
    time: (value.getHours() << 11) | (value.getMinutes() << 5) | (value.getSeconds() >> 1),
    date: ((year - 1980) << 9) | ((value.getMonth() + 1) << 5) | value.getDate(),
  };
}

// ─── CRC-32 ────────────────────────────────────────────────────────────────

let table: Uint32Array | null = null;

function crcTable(): Uint32Array {
  if (table) return table;
  const next = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let value = i;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    next[i] = value >>> 0;
  }
  table = next;
  return next;
}

export function crc32(bytes: Uint8Array): number {
  const lookup = crcTable();
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = lookup[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function* toAsync<T>(iterator: Iterator<T>): AsyncIterator<T> {
  let next = iterator.next();
  while (!next.done) {
    yield next.value;
    next = iterator.next();
  }
}
