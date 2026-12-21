export interface KeycodeOption {
  code: string;
  shortLabel: string;
  description: string;
  group: 'Basic' | 'Modifiers' | 'Navigation' | 'Media' | 'Layers' | 'Macros';
}

export const KEYCODE_OPTIONS: KeycodeOption[] = [
  // Basic
  { code: 'KC_ESC', shortLabel: 'ESC', description: 'Escape', group: 'Basic' },
  { code: 'KC_TAB', shortLabel: 'TAB', description: 'Tab', group: 'Basic' },
  { code: 'KC_ENT', shortLabel: 'ENTER', description: 'Enter / Return', group: 'Basic' },
  { code: 'KC_SPC', shortLabel: 'SPACE', description: 'Spacebar', group: 'Basic' },
  { code: 'KC_BSPC', shortLabel: 'BKSP', description: 'Backspace', group: 'Basic' },
  { code: 'KC_DEL', shortLabel: 'DEL', description: 'Delete', group: 'Basic' },
  { code: 'KC_CAPS', shortLabel: 'CAPS', description: 'Caps Lock', group: 'Basic' },
  { code: 'KC_TRNS', shortLabel: '▽', description: 'Transparent (Fallthrough)', group: 'Basic' },
  { code: 'KC_NO', shortLabel: '∅', description: 'Disabled / No-Op', group: 'Basic' },

  // Modifiers
  { code: 'KC_LCTL', shortLabel: 'LCTRL', description: 'Left Control', group: 'Modifiers' },
  { code: 'KC_LSFT', shortLabel: 'LSHFT', description: 'Left Shift', group: 'Modifiers' },
  { code: 'KC_LALT', shortLabel: 'LALT', description: 'Left Alt', group: 'Modifiers' },
  { code: 'KC_LGUI', shortLabel: 'WIN', description: 'Left Super / Win', group: 'Modifiers' },
  { code: 'KC_RCTL', shortLabel: 'RCTRL', description: 'Right Control', group: 'Modifiers' },
  { code: 'KC_RSFT', shortLabel: 'RSHFT', description: 'Right Shift', group: 'Modifiers' },
  { code: 'KC_RALT', shortLabel: 'RALT', description: 'Right Alt / AltGr', group: 'Modifiers' },

  // Navigation
  { code: 'KC_UP', shortLabel: 'UP', description: 'Arrow Up', group: 'Navigation' },
  { code: 'KC_DOWN', shortLabel: 'DOWN', description: 'Arrow Down', group: 'Navigation' },
  { code: 'KC_LEFT', shortLabel: 'LEFT', description: 'Arrow Left', group: 'Navigation' },
  { code: 'KC_RGHT', shortLabel: 'RIGHT', description: 'Arrow Right', group: 'Navigation' },
  { code: 'KC_HOME', shortLabel: 'HOME', description: 'Home', group: 'Navigation' },
  { code: 'KC_END', shortLabel: 'END', description: 'End', group: 'Navigation' },
  { code: 'KC_PGUP', shortLabel: 'PGUP', description: 'Page Up', group: 'Navigation' },
  { code: 'KC_PGDN', shortLabel: 'PGDN', description: 'Page Down', group: 'Navigation' },

  // Media
  { code: 'KC_MUTE', shortLabel: 'MUTE', description: 'Audio Mute', group: 'Media' },
  { code: 'KC_VOLU', shortLabel: 'VOL+', description: 'Volume Up', group: 'Media' },
  { code: 'KC_VOLD', shortLabel: 'VOL-', description: 'Volume Down', group: 'Media' },
  { code: 'KC_MPLY', shortLabel: 'PLAY', description: 'Play / Pause', group: 'Media' },
  { code: 'KC_MNXT', shortLabel: 'NEXT', description: 'Next Track', group: 'Media' },
  { code: 'KC_MPRV', shortLabel: 'PREV', description: 'Previous Track', group: 'Media' },

  // Layers
  { code: 'MO(1)', shortLabel: 'MO(1)', description: 'Momentary Layer 1 (FN)', group: 'Layers' },
  { code: 'MO(2)', shortLabel: 'MO(2)', description: 'Momentary Layer 2', group: 'Layers' },
  { code: 'MO(3)', shortLabel: 'MO(3)', description: 'Momentary Layer 3', group: 'Layers' },
  { code: 'TG(1)', shortLabel: 'TG(1)', description: 'Toggle Layer 1', group: 'Layers' },

  // Macros
  { code: 'MACRO(0)', shortLabel: 'M0', description: 'Execute Macro Slot 0', group: 'Macros' },
  { code: 'MACRO(1)', shortLabel: 'M1', description: 'Execute Macro Slot 1', group: 'Macros' },
  { code: 'MACRO(2)', shortLabel: 'M2', description: 'Execute Macro Slot 2', group: 'Macros' },
];

export const MOUSE_ACTIONS: string[] = [
  'Left Click',
  'Right Click',
  'Middle Click',
  'Forward',
  'Back',
  'Next DPI Stage',
  'Previous DPI Stage',
  'DPI Shift (400)',
  'Play / Pause',
  'Mute Microphone',
  'Push-to-Talk',
  'Disabled',
];

export function formatKeycodeShort(keycode: string): string {
  const match = KEYCODE_OPTIONS.find((k) => k.code === keycode);
  if (match) return match.shortLabel;
  if (keycode.startsWith('KC_')) return keycode.slice(3);
  return keycode;
}

export function linearPeakToDbfs(linear: number): number {
  if (linear <= 1e-6) return -60;
  return Math.max(-60, Math.min(0, 20 * Math.log10(linear)));
}

export function formatVidPid(vid?: number | null, pid?: number | null): string {
  if (vid == null || pid == null) return 'OS-AUDIO';
  return `${vid.toString(16).toUpperCase().padStart(4, '0')}:${pid
    .toString(16)
    .toUpperCase()
    .padStart(4, '0')}`;
}
