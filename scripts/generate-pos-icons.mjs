import { mkdir, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';

const out = new URL('../apps/pos/src-tauri/icons/', import.meta.url);
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}

function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const size = Buffer.alloc(4); size.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4); checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([size, name, data, checksum]);
}

function insidePolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i]; const [xj, yj] = points[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function render(size) {
  const pixels = Buffer.alloc(size * size * 4);
  const scale = size / 512;
  const roundedSquare = (x, y, low, high, radius) => {
    if (x < low || x > high || y < low || y > high) return false;
    const left = x < low + radius; const right = x > high - radius;
    const top = y < low + radius; const bottom = y > high - radius;
    if (!(left || right) || !(top || bottom)) return true;
    const cx = left ? low + radius : high - radius;
    const cy = top ? low + radius : high - radius;
    return Math.hypot(x - cx, y - cy) <= radius;
  };
  const shapes = [
    { color: [255, 255, 255], points: [[116, 392], [215, 138], [263, 138], [174, 392]] },
    { color: [255, 255, 255], points: [[250, 138], [299, 138], [398, 392], [339, 392]] },
    { color: [255, 255, 255], points: [[185, 291], [331, 291], [350, 339], [166, 339]] },
  ];
  const circle = { x: 365, y: 146, radius: 24, color: [236, 195, 116] };
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      const x = (px + 0.5) / scale; const y = (py + 0.5) / scale;
      const outer = roundedSquare(x, y, 18, 494, 90);
      let color = outer ? [79, 70, 229] : [0, 0, 0, 0];
      if (roundedSquare(x, y, 38, 474, 72)) color = [17, 24, 39];
      for (const shape of shapes) if (insidePolygon(x, y, shape.points)) color = shape.color;
      if (Math.hypot(x - circle.x, y - circle.y) <= circle.radius) color = circle.color;
      const offset = (py * size + px) * 4;
      pixels[offset] = color[0]; pixels[offset + 1] = color[1]; pixels[offset + 2] = color[2]; pixels[offset + 3] = color[3] ?? 255;
    }
  }
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y += 1) pixels.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

await mkdir(out, { recursive: true });
const png512 = render(512);
const png256 = render(256);
await writeFile(new URL('icon.png', out), png512);

const iconHeader = Buffer.alloc(22);
iconHeader.writeUInt16LE(0, 0); iconHeader.writeUInt16LE(1, 2); iconHeader.writeUInt16LE(1, 4);
iconHeader[6] = 0; iconHeader[7] = 0; iconHeader[8] = 0; iconHeader[9] = 0;
iconHeader.writeUInt16LE(1, 10); iconHeader.writeUInt16LE(32, 12);
iconHeader.writeUInt32LE(png256.length, 14); iconHeader.writeUInt32LE(22, 18);
await writeFile(new URL('icon.ico', out), Buffer.concat([iconHeader, png256]));

const icnsChunk = Buffer.alloc(8);
icnsChunk.write('ic09', 0); icnsChunk.writeUInt32BE(png512.length + 8, 4);
const icnsHeader = Buffer.alloc(8);
icnsHeader.write('icns', 0); icnsHeader.writeUInt32BE(png512.length + 16, 4);
await writeFile(new URL('icon.icns', out), Buffer.concat([icnsHeader, icnsChunk, png512]));
