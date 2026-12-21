import { describe, expect, it } from 'vitest';
import { formatKeycodeShort, formatVidPid, linearPeakToDbfs } from './keycodes';

describe('keycodes & hardware telemetry helpers', () => {
  it('formats standard and custom QMK keycodes concisely', () => {
    expect(formatKeycodeShort('KC_ESC')).toBe('ESC');
    expect(formatKeycodeShort('MO(1)')).toBe('MO(1)');
    expect(formatKeycodeShort('KC_TRNS')).toBe('▽');
    expect(formatKeycodeShort('KC_A')).toBe('A');
  });

  it('converts normalized WASAPI linear peaks to dBFS accurately', () => {
    expect(linearPeakToDbfs(0)).toBe(-60);
    expect(linearPeakToDbfs(1)).toBeCloseTo(0, 3);
    expect(linearPeakToDbfs(0.5)).toBeCloseTo(-6.02, 1);
  });

  it('formats USB VID:PID pairs cleanly with zero padding', () => {
    expect(formatVidPid(0x046d, 0xc54d)).toBe('046D:C54D');
    expect(formatVidPid(null, null)).toBe('OS-AUDIO');
  });
});
