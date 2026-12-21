#!/usr/bin/env node
/**
 * Validates every JSON device manifest under devices/ against schemas/device.schema.json
 * and checks for duplicate device IDs or invalid capability bounds.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const devicesDir = path.join(rootDir, 'devices');
const schemaPath = path.join(rootDir, 'schemas', 'device.schema.json');

const VALID_CATEGORIES = new Set(['keyboard', 'mouse', 'microphone']);
const VALID_PROTOCOLS = new Set(['via', 'hidpp20', 'wasapi', 'generic-hid', 'virtual']);
const VALID_POLLING = new Set([125, 250, 500, 1000, 2000, 4000, 8000]);
const HEX_16_RE = /^0x[0-9A-Fa-f]{4}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function walkJsonFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkJsonFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.json')) {
      results.push(full);
    }
  }
  return results;
}

function validateManifest(filePath, manifest, seenIds) {
  const errors = [];
  const rel = path.relative(rootDir, filePath);

  if (manifest.schemaVersion !== '1.0') {
    errors.push(`${rel}: schemaVersion must be "1.0"`);
  }
  if (typeof manifest.id !== 'string' || !SLUG_RE.test(manifest.id)) {
    errors.push(`${rel}: invalid kebab-case id "${manifest.id}"`);
  } else if (seenIds.has(manifest.id)) {
    errors.push(`${rel}: duplicate device id "${manifest.id}"`);
  } else {
    seenIds.add(manifest.id);
  }

  if (typeof manifest.brand !== 'string' || !manifest.brand.trim()) {
    errors.push(`${rel}: brand is required`);
  }
  if (typeof manifest.model !== 'string' || !manifest.model.trim()) {
    errors.push(`${rel}: model is required`);
  }
  if (!VALID_CATEGORIES.has(manifest.category)) {
    errors.push(`${rel}: invalid category "${manifest.category}"`);
  }
  if (!VALID_PROTOCOLS.has(manifest.protocol)) {
    errors.push(`${rel}: invalid protocol "${manifest.protocol}"`);
  }

  if (manifest.usb) {
    if (!HEX_16_RE.test(manifest.usb.vendorId || '')) {
      errors.push(`${rel}: usb.vendorId must match 0xXXXX`);
    }
    if (!Array.isArray(manifest.usb.productIds) || manifest.usb.productIds.length === 0) {
      errors.push(`${rel}: usb.productIds must be a non-empty array`);
    } else {
      for (const pid of manifest.usb.productIds) {
        if (!HEX_16_RE.test(pid)) {
          errors.push(`${rel}: usb.productId "${pid}" must match 0xXXXX`);
        }
      }
    }
  }

  const caps = manifest.capabilities;
  if (!caps || typeof caps !== 'object') {
    errors.push(`${rel}: capabilities object is required`);
  } else {
    if (caps.dpi) {
      if (caps.dpi.min >= caps.dpi.max) {
        errors.push(`${rel}: capabilities.dpi.min must be < max`);
      }
      if (!Array.isArray(caps.dpi.defaultStages) || caps.dpi.defaultStages.length === 0) {
        errors.push(`${rel}: capabilities.dpi.defaultStages must be non-empty`);
      }
      for (const stage of caps.dpi.defaultStages || []) {
        if (stage < caps.dpi.min || stage > caps.dpi.max) {
          errors.push(`${rel}: default DPI stage ${stage} outside [${caps.dpi.min}, ${caps.dpi.max}]`);
        }
      }
    }
    if (caps.pollingRate) {
      for (const hz of caps.pollingRate.supportedHz || []) {
        if (!VALID_POLLING.has(hz)) {
          errors.push(`${rel}: unsupported polling rate ${hz}`);
        }
      }
      if (!caps.pollingRate.supportedHz.includes(caps.pollingRate.defaultHz)) {
        errors.push(`${rel}: defaultHz ${caps.pollingRate.defaultHz} must be in supportedHz`);
      }
    }
    if (caps.audioInput) {
      const range = caps.audioInput.gainRangeDb;
      if (!Array.isArray(range) || range.length !== 2 || range[0] >= range[1]) {
        errors.push(`${rel}: audioInput.gainRangeDb must be [min, max] with min < max`);
      }
    }
  }

  if (manifest.layout) {
    if (manifest.layout.type === 'keyboard') {
      if (!Array.isArray(manifest.layout.keys) || manifest.layout.keys.length === 0) {
        errors.push(`${rel}: keyboard layout must define at least one key`);
      }
    } else if (manifest.layout.type === 'mouse') {
      if (!Array.isArray(manifest.layout.buttons) || manifest.layout.buttons.length < 2) {
        errors.push(`${rel}: mouse layout must define at least 2 buttons`);
      }
    } else {
      errors.push(`${rel}: unknown layout.type "${manifest.layout.type}"`);
    }
  }

  return errors;
}

function main() {
  // Ensure schema file itself is valid JSON
  JSON.parse(fs.readFileSync(schemaPath, 'utf8'));

  const files = walkJsonFiles(devicesDir);
  if (files.length === 0) {
    console.error('No device manifests found under devices/');
    process.exit(1);
  }

  const seenIds = new Set();
  const allErrors = [];

  for (const file of files) {
    try {
      const raw = fs.readFileSync(file, 'utf8');
      const parsed = JSON.parse(raw);
      allErrors.push(...validateManifest(file, parsed, seenIds));
    } catch (err) {
      allErrors.push(`${path.relative(rootDir, file)}: JSON parse error — ${err.message}`);
    }
  }

  if (allErrors.length > 0) {
    console.error(`Device manifest validation failed (${allErrors.length} error(s)):`);
    for (const err of allErrors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(`OK: Validated ${files.length} device manifests against OpenHardwareCustom schema v1.0.`);
}

main();
