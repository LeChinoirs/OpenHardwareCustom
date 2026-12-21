import { invoke } from '@tauri-apps/api/core';
import kb75Manifest from '../../devices/virtual/bench-75-keyboard.json';
import m1Manifest from '../../devices/virtual/bench-m1-mouse.json';
import micManifest from '../../devices/virtual/bench-cast-mic.json';
import type {
  DeviceCommand,
  DeviceDescriptor,
  DeviceLayout,
  DeviceState,
  PacketLogEntry,
  Profile,
} from '../types/hardware';

const PROFILE_STORAGE_KEY = 'ohc.v1.profiles';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function parseHex(value?: string): number | null {
  if (!value) return null;
  const cleaned = value.replace(/^0x/i, '');
  const parsed = Number.parseInt(cleaned, 16);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * In-browser simulation engine mirroring `crates/ohc-driver-virtual`.
 * Enables full interactive UI development, Demo Mode, and automated frontend testing
 * without requiring a compiled Tauri shell.
 */
class BrowserHardwareSimulator {
  private demoMode = true;
  private daemonMode = false;
  private logs: PacketLogEntry[] = [];
  private states = new Map<string, DeviceState>();
  private descriptors: DeviceDescriptor[];

  constructor() {
    this.descriptors = [
      {
        id: 'virtual:bench-75',
        manifestId: kb75Manifest.id,
        brand: kb75Manifest.brand,
        model: kb75Manifest.model,
        category: 'keyboard',
        protocol: 'via',
        vendorId: parseHex(kb75Manifest.usb.vendorId),
        productId: parseHex(kb75Manifest.usb.productIds[0]),
        connected: true,
        isVirtual: true,
        capabilities: kb75Manifest.capabilities,
        layout: kb75Manifest.layout as DeviceLayout,
      },
      {
        id: 'virtual:bench-m1',
        manifestId: m1Manifest.id,
        brand: m1Manifest.brand,
        model: m1Manifest.model,
        category: 'mouse',
        protocol: 'hidpp20',
        vendorId: parseHex(m1Manifest.usb.vendorId),
        productId: parseHex(m1Manifest.usb.productIds[0]),
        connected: true,
        isVirtual: true,
        capabilities: m1Manifest.capabilities,
        layout: m1Manifest.layout as DeviceLayout,
      },
      {
        id: 'virtual:bench-cast',
        manifestId: micManifest.id,
        brand: micManifest.brand,
        model: micManifest.model,
        category: 'microphone',
        protocol: 'wasapi',
        vendorId: parseHex(micManifest.usb.vendorId),
        productId: parseHex(micManifest.usb.productIds[0]),
        connected: true,
        isVirtual: true,
        capabilities: {
          ...micManifest.capabilities,
          audioInput: {
            ...micManifest.capabilities.audioInput,
            gainRangeDb: micManifest.capabilities.audioInput.gainRangeDb as [number, number],
          },
        },
        layout: null,
      },
      {
        id: 'generic:2516:011f',
        manifestId: null,
        brand: 'Cooler Master',
        model: 'CK550 V2 (Unmapped Demo)',
        category: 'keyboard',
        protocol: 'generic-hid',
        vendorId: 0x2516,
        productId: 0x011f,
        connected: true,
        isVirtual: true,
        capabilities: {},
        layout: null,
      },
    ];

    this.states.set('virtual:bench-75', {
      deviceId: 'virtual:bench-75',
      activeOnboardSlot: 0,
      onboardDirty: false,
      activeLayer: 0,
      keymap: {
        '1:0:14': 'KC_MPLY',
        '1:1:14': 'KC_VOLU',
        '1:2:14': 'KC_VOLD',
      },
      macros: [
        { id: 0, name: 'Git Status', sequence: 'git status{ENTER}' },
        { id: 1, name: 'Mute Discord', sequence: '{LCTL+LSFT+M}' },
      ],
      lighting: {
        enabled: true,
        effect: 'Static',
        brightness: 78,
        speed: 45,
        primaryColor: '#F59E0B',
      },
    });

    this.states.set('virtual:bench-m1', {
      deviceId: 'virtual:bench-m1',
      activeOnboardSlot: 0,
      onboardDirty: false,
      battery: { percentage: 84, status: 'discharging' },
      dpiStages: [
        { dpi: 400, color: '#38BDF8' },
        { dpi: 800, color: '#F59E0B' },
        { dpi: 1600, color: '#22C55E' },
        { dpi: 3200, color: '#F43F5E' },
      ],
      activeDpiStage: 1,
      pollingRateHz: 1000,
      mouseButtons: [
        { id: 1, action: 'Left Click' },
        { id: 2, action: 'Right Click' },
        { id: 3, action: 'Middle Click' },
        { id: 4, action: 'Forward' },
        { id: 5, action: 'Back' },
        { id: 6, action: 'Next DPI Stage' },
      ],
      lighting: {
        enabled: true,
        effect: 'Static',
        brightness: 60,
        speed: 30,
        primaryColor: '#F59E0B',
      },
    });

    this.states.set('virtual:bench-cast', {
      deviceId: 'virtual:bench-cast',
      activeOnboardSlot: 0,
      onboardDirty: false,
      audioInput: {
        gainScalar: 0.72,
        gainDb: 12.0,
        muted: false,
        monitoringLevel: 0.35,
        highPassFilter: true,
        clipguard: true,
        polarPattern: 'Cardioid',
        ledRingEnabled: true,
      },
    });

    this.states.set('generic:2516:011f', {
      deviceId: 'generic:2516:011f',
      activeOnboardSlot: 0,
      onboardDirty: false,
    });

    this.pushLog(
      'virtual:bench-75',
      'via',
      'info',
      'Browser Demo Engine initialized (QMK/VIA, HID++ 2.0, WASAPI simulated)',
      '01 00 0C 00'
    );
  }

  private pushLog(
    deviceId: string,
    protocol: DeviceDescriptor['protocol'],
    direction: PacketLogEntry['direction'],
    summary: string,
    hexPayload: string
  ) {
    this.logs.push({
      timestampMs: Date.now(),
      deviceId,
      protocol,
      direction,
      summary,
      hexPayload,
    });
    if (this.logs.length > 200) {
      this.logs.splice(0, this.logs.length - 200);
    }
  }

  listDevices(): DeviceDescriptor[] {
    return this.demoMode ? [...this.descriptors] : [];
  }

  getDeviceState(deviceId: string): DeviceState {
    const state = this.states.get(deviceId);
    if (!state) throw new Error(`Device not found: ${deviceId}`);
    return structuredClone(state);
  }

  applyCommand(deviceId: string, command: DeviceCommand): DeviceState {
    const current = this.states.get(deviceId);
    if (!current) throw new Error(`Device not found: ${deviceId}`);
    const next = structuredClone(current);

    switch (command.type) {
      case 'setDpiStages': {
        next.dpiStages = command.stages;
        next.activeDpiStage = command.activeIndex;
        next.onboardDirty = true;
        const dpi = command.stages[command.activeIndex]?.dpi ?? 800;
        const hi = ((dpi >> 8) & 0xff).toString(16).toUpperCase().padStart(2, '0');
        const lo = (dpi & 0xff).toString(16).toUpperCase().padStart(2, '0');
        this.pushLog(
          deviceId,
          'hidpp20',
          'tx',
          `HID++ 0x2201 SetSensorDpi -> ${dpi} DPI (Stage ${command.activeIndex + 1})`,
          `11 FF 08 3A 00 ${hi} ${lo}`
        );
        break;
      }
      case 'setPollingRate': {
        next.pollingRateHz = command.hz;
        next.onboardDirty = true;
        this.pushLog(
          deviceId,
          'hidpp20',
          'tx',
          `HID++ 0x8060/0x8061 SetReportRate -> ${command.hz} Hz`,
          `11 FF 09 2A ${(command.hz / 125).toString(16).toUpperCase().padStart(2, '0')} 00 00`
        );
        break;
      }
      case 'setMouseButton': {
        if (next.mouseButtons) {
          const btn = next.mouseButtons.find((b) => b.id === command.id);
          if (btn) btn.action = command.action;
        }
        next.onboardDirty = true;
        this.pushLog(
          deviceId,
          'hidpp20',
          'tx',
          `Button #${command.id} bound -> ${command.action}`,
          `11 FF 0B 3A 0${command.id} 01 00`
        );
        break;
      }
      case 'setKeyBinding': {
        next.keymap = next.keymap ?? {};
        next.keymap[`${command.layer}:${command.row}:${command.col}`] = command.keycode;
        next.onboardDirty = true;
        this.pushLog(
          deviceId,
          'via',
          'tx',
          `VIA 0x05 SetKey L${command.layer} (${command.row},${command.col}) -> ${command.keycode}`,
          `05 0${command.layer} ${command.row.toString(16).toUpperCase().padStart(2, '0')} ${command.col
            .toString(16)
            .toUpperCase()
            .padStart(2, '0')} 00 04`
        );
        break;
      }
      case 'setActiveLayer': {
        next.activeLayer = command.layer;
        break;
      }
      case 'setMacro': {
        next.macros = next.macros ?? [];
        const idx = next.macros.findIndex((m) => m.id === command.slot.id);
        if (idx >= 0) next.macros[idx] = command.slot;
        else next.macros.push(command.slot);
        next.onboardDirty = true;
        this.pushLog(
          deviceId,
          'via',
          'tx',
          `VIA Macro #${command.slot.id} updated ("${command.slot.name}")`,
          '0E 00 10 00'
        );
        break;
      }
      case 'setLighting': {
        next.lighting = command.lighting;
        next.onboardDirty = true;
        const hexB = Math.round((command.lighting.brightness / 100) * 255)
          .toString(16)
          .toUpperCase()
          .padStart(2, '0');
        this.pushLog(
          deviceId,
          'via',
          'tx',
          `RGB Matrix -> ${command.lighting.effect} (${command.lighting.brightness}%) ${command.lighting.primaryColor}`,
          `07 03 01 ${hexB}`
        );
        break;
      }
      case 'setAudioInput': {
        if (next.audioInput) {
          if (command.gainScalar !== undefined) {
            next.audioInput.gainScalar = Math.max(0, Math.min(1, command.gainScalar));
            next.audioInput.gainDb = Number((-36 + next.audioInput.gainScalar * 72).toFixed(1));
          }
          if (command.muted !== undefined) next.audioInput.muted = command.muted;
          if (command.monitoringLevel !== undefined)
            next.audioInput.monitoringLevel = Math.max(0, Math.min(1, command.monitoringLevel));
          if (command.highPassFilter !== undefined)
            next.audioInput.highPassFilter = command.highPassFilter;
          if (command.clipguard !== undefined) next.audioInput.clipguard = command.clipguard;
          if (command.polarPattern !== undefined) next.audioInput.polarPattern = command.polarPattern;
          if (command.ledRingEnabled !== undefined)
            next.audioInput.ledRingEnabled = command.ledRingEnabled;

          this.pushLog(
            deviceId,
            'wasapi',
            'info',
            `WASAPI Audio Gain=${Math.round(next.audioInput.gainScalar * 100)}% (${next.audioInput.gainDb >= 0 ? '+' : ''}${next.audioInput.gainDb} dB) Mute=${next.audioInput.muted}`,
            'WASAPI/COM'
          );
        }
        break;
      }
      case 'selectOnboardSlot': {
        next.activeOnboardSlot = command.slot;
        this.pushLog(
          deviceId,
          'hidpp20',
          'tx',
          `Activated onboard memory slot #${command.slot + 1}`,
          `11 FF 81 1A 0${command.slot}`
        );
        break;
      }
    }

    this.states.set(deviceId, next);
    return structuredClone(next);
  }

  commitOnboard(deviceId: string): void {
    const state = this.states.get(deviceId);
    if (!state) return;
    state.onboardDirty = false;
    this.pushLog(
      deviceId,
      'via',
      'tx',
      'Committed changes to onboard EEPROM — safe to quit app (0% RAM)',
      '09 03 00 00'
    );
  }

  getAudioPeak(deviceId: string): number | null {
    const state = this.states.get(deviceId);
    if (!state?.audioInput) return null;
    if (state.audioInput.muted) return 0;
    const t = Date.now() / 1000;
    const wave =
      0.26 +
      0.28 * Math.abs(Math.sin(t * 3.4)) +
      0.22 * Math.abs(Math.cos(t * 8.1)) +
      0.1 * Math.abs(Math.sin(t * 14.3));
    return Math.min(0.98, Math.max(0, wave * state.audioInput.gainScalar));
  }

  generateStarterManifest(deviceId: string): string {
    const dev = this.descriptors.find((d) => d.id === deviceId);
    if (!dev) throw new Error(`Device not found: ${deviceId}`);
    const slug = `${dev.brand}-${dev.model}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const starter = {
      $schema: '../../schemas/device.schema.json',
      schemaVersion: '1.0',
      id: slug || 'custom-device',
      brand: dev.brand,
      model: dev.model,
      category: dev.category,
      protocol: dev.protocol,
      ...(dev.vendorId != null && dev.productId != null
        ? {
            usb: {
              vendorId: `0x${dev.vendorId.toString(16).toUpperCase().padStart(4, '0')}`,
              productIds: [`0x${dev.productId.toString(16).toUpperCase().padStart(4, '0')}`],
            },
          }
        : {}),
      capabilities: dev.capabilities,
      notes: 'Generated starter manifest from OpenHardwareCustom. Fill capabilities and open a PR!',
    };
    return JSON.stringify(starter, null, 2);
  }

  setDemoMode(enabled: boolean) {
    this.demoMode = enabled;
  }

  getDemoMode(): boolean {
    return this.demoMode;
  }

  setDaemonMode(enabled: boolean) {
    this.daemonMode = enabled;
    this.pushLog(
      'system',
      'virtual',
      'info',
      enabled
        ? 'Optional Tray Daemon ENABLED — background foreground-window auto-profile switching active'
        : 'Onboard-First mode active — closing app exits completely (0% RAM)',
      enabled ? 'DAEMON:ON' : 'DAEMON:OFF'
    );
  }

  getDaemonMode(): boolean {
    return this.daemonMode;
  }

  getPacketLogs(): PacketLogEntry[] {
    return [...this.logs];
  }

  clearPacketLogs(): void {
    this.logs = [];
  }

  listProfiles(): Profile[] {
    try {
      const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as Profile[];
    } catch {
      // Fallback to seeded demo profiles
    }
    return [
      {
        schemaVersion: '1.0',
        id: 'fps-esports',
        name: 'FPS Low-Sens (400 DPI / 4000 Hz)',
        deviceId: 'virtual:bench-m1',
        appTriggers: ['cs2.exe', 'VALORANT-Win64-Shipping.exe'],
        createdAt: '2026-12-21T00:00:00Z',
        settings: this.getDeviceState('virtual:bench-m1'),
      },
      {
        schemaVersion: '1.0',
        id: 'broadcast-voice',
        name: 'Podcast / Discord Broadcast',
        deviceId: 'virtual:bench-cast',
        appTriggers: ['obs64.exe', 'Discord.exe'],
        createdAt: '2026-12-21T00:00:00Z',
        settings: this.getDeviceState('virtual:bench-cast'),
      },
    ];
  }

  saveProfile(profile: Profile): void {
    const existing = this.listProfiles().filter((p) => p.id !== profile.id);
    existing.push(profile);
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(existing));
    } catch {
      // Ignore storage quota errors in restricted contexts
    }
  }

  deleteProfile(profileId: string): void {
    const next = this.listProfiles().filter((p) => p.id !== profileId);
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
}

const simulator = new BrowserHardwareSimulator();

export const hardwareBridge = {
  isNativeDesktop(): boolean {
    return isTauriRuntime();
  },

  async listDevices(): Promise<DeviceDescriptor[]> {
    if (isTauriRuntime()) return invoke<DeviceDescriptor[]>('list_devices');
    return simulator.listDevices();
  },

  async getDeviceState(deviceId: string): Promise<DeviceState> {
    if (isTauriRuntime()) return invoke<DeviceState>('get_device_state', { deviceId });
    return simulator.getDeviceState(deviceId);
  },

  async applyCommand(deviceId: string, command: DeviceCommand): Promise<DeviceState> {
    if (isTauriRuntime()) {
      return invoke<DeviceState>('apply_device_command', { deviceId, command });
    }
    return simulator.applyCommand(deviceId, command);
  },

  async commitOnboard(deviceId: string): Promise<void> {
    if (isTauriRuntime()) return invoke<void>('commit_onboard', { deviceId });
    simulator.commitOnboard(deviceId);
  },

  async getAudioPeak(deviceId: string): Promise<number | null> {
    if (isTauriRuntime()) return invoke<number | null>('get_audio_peak', { deviceId });
    return simulator.getAudioPeak(deviceId);
  },

  async setDemoMode(enabled: boolean): Promise<void> {
    if (isTauriRuntime()) return invoke<void>('set_demo_mode', { enabled });
    simulator.setDemoMode(enabled);
  },

  async getDemoMode(): Promise<boolean> {
    if (isTauriRuntime()) return invoke<boolean>('get_demo_mode');
    return simulator.getDemoMode();
  },

  async setDaemonMode(enabled: boolean): Promise<void> {
    if (isTauriRuntime()) return invoke<void>('set_daemon_mode', { enabled });
    simulator.setDaemonMode(enabled);
  },

  async getDaemonMode(): Promise<boolean> {
    if (isTauriRuntime()) return invoke<boolean>('get_daemon_mode');
    return simulator.getDaemonMode();
  },

  async generateStarterManifest(deviceId: string): Promise<string> {
    if (isTauriRuntime()) return invoke<string>('generate_starter_manifest', { deviceId });
    return simulator.generateStarterManifest(deviceId);
  },

  async getPacketLogs(): Promise<PacketLogEntry[]> {
    if (isTauriRuntime()) return invoke<PacketLogEntry[]>('get_packet_logs');
    return simulator.getPacketLogs();
  },

  async clearPacketLogs(): Promise<void> {
    if (isTauriRuntime()) return invoke<void>('clear_packet_logs');
    simulator.clearPacketLogs();
  },

  async listProfiles(): Promise<Profile[]> {
    if (isTauriRuntime()) return invoke<Profile[]>('list_profiles');
    return simulator.listProfiles();
  },

  async saveProfile(profile: Profile): Promise<void> {
    if (isTauriRuntime()) return invoke<void>('save_profile', { profile });
    simulator.saveProfile(profile);
  },

  async deleteProfile(profileId: string): Promise<void> {
    if (isTauriRuntime()) return invoke<void>('delete_profile', { profileId });
    simulator.deleteProfile(profileId);
  },
};
