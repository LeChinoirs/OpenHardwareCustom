#!/usr/bin/env node
/**
 * Generates deterministic PNG (32x32, 128x128, 256x256) and Windows ICO icons
 * for OpenHardwareCustom using only Node.js built-ins.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const iconsDir = path.resolve(__dirname, '..', 'src-tauri', 'icons');
fs.mkdirSync(iconsDir, { recursive: true });

// CRC32 table for valid PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // Filter type 0 (None)
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function renderLogoRgba(size) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const radius = size * 0.44;
  const innerRing = size * 0.30;
  const outerRing = size * 0.36;
  const coreRadius = size * 0.13;
  const cornerR = size * 0.20;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;

      // Rounded square chassis mask
      const dxBox = Math.max(0, Math.abs(x - cx) - (radius - cornerR));
      const dyBox = Math.max(0, Math.abs(y - cy) - (radius - cornerR));
      const boxDist = Math.hypot(dxBox, dyBox) - cornerR;

      if (boxDist > 0.5) {
        buf[idx + 3] = 0;
        continue;
      }

      // Base anodized graphite chassis (#131518) with machined rim (#282C34)
      let r = 19, g = 21, b = 24, a = 255;
      if (boxDist > -size * 0.03) {
        r = 46; g = 51; b = 60;
      }

      // Precision hardware encoder ring + 4 cardinal ticks + amber center dial
      const dist = Math.hypot(x - cx, y - cy);
      const angle = Math.atan2(y - cy, x - cx);

      if (dist >= innerRing && dist <= outerRing) {
        // Leave a calibrated open gap at top-right (-60deg..-20deg)
        const deg = (angle * 180) / Math.PI;
        if (deg > -58 && deg < -22) {
          r = 245; g = 158; b = 11; // Amber indicator #F59E0B
        } else {
          r = 228; g = 232; b = 238; // Silkscreen white
        }
      } else if (dist <= coreRadius) {
        r = 245; g = 158; b = 11; // Amber hardware core
      } else if (Math.abs(x - cx) < size * 0.025 && dist > outerRing && dist < radius * 0.9) {
        r = 92; g = 99; b = 112;
      } else if (Math.abs(y - cy) < size * 0.025 && dist > outerRing && dist < radius * 0.9) {
        r = 92; g = 99; b = 112;
      }

      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = a;
    }
  }
  return buf;
}

function encodeIco(pngBuffers, sizes) {
  const count = pngBuffers.length;
  const header = Buffer.alloc(6 + count * 16);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type: ICO
  header.writeUInt16LE(count, 4);

  let offset = header.length;
  for (let i = 0; i < count; i++) {
    const size = sizes[i];
    const png = pngBuffers[i];
    const entryOffset = 6 + i * 16;
    header[entryOffset] = size >= 256 ? 0 : size;
    header[entryOffset + 1] = size >= 256 ? 0 : size;
    header[entryOffset + 2] = 0;
    header[entryOffset + 3] = 0;
    header.writeUInt16LE(1, entryOffset + 4);
    header.writeUInt16LE(32, entryOffset + 6);
    header.writeUInt32LE(png.length, entryOffset + 8);
    header.writeUInt32LE(offset, entryOffset + 12);
    offset += png.length;
  }

  return Buffer.concat([header, ...pngBuffers]);
}

const png32 = encodePng(32, 32, renderLogoRgba(32));
const png128 = encodePng(128, 128, renderLogoRgba(128));
const png256 = encodePng(256, 256, renderLogoRgba(256));
const ico = encodeIco([png32, png128, png256], [32, 128, 256]);

fs.writeFileSync(path.join(iconsDir, '32x32.png'), png32);
fs.writeFileSync(path.join(iconsDir, '128x128.png'), png128);
fs.writeFileSync(path.join(iconsDir, 'icon.png'), png256);
fs.writeFileSync(path.join(iconsDir, 'icon.ico'), ico);

console.log('Generated src-tauri/icons/{32x32.png,128x128.png,icon.png,icon.ico}');
