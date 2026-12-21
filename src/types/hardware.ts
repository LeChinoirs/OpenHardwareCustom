export type DeviceCategory = 'keyboard' | 'mouse' | 'microphone';

export type ProtocolId = 'via' | 'hidpp20' | 'wasapi' | 'generic-hid' | 'virtual';

export interface OnboardMemoryCapability {
  supported: boolean;
  profileSlots: number;
}

export interface BatteryCapability {
  supported: boolean;
  rechargeable: boolean;
}

export interface DpiCapability {
  min: number;
  max: number;
  step: number;
  maxStages: number;
  defaultStages: number[];
}

export interface PollingRateCapability {
  supportedHz: number[];
  defaultHz: number;
}

export interface KeymapCapability {
  layers: number;
  rows: number;
  cols: number;
  supportsMacros: boolean;
  maxMacroSlots: number;
}

export interface LightingCapability {
  supported: boolean;
  perKey: boolean;
  zones: string[];
  effects: string[];
}

export interface AudioInputCapability {
  gainRangeDb: [number, number];
  hasMute: boolean;
  hasMonitoring: boolean;
  hasVuMeter: boolean;
  hardwareControls?: string[];
  polarPatterns?: string[];
}

export interface DeviceCapabilities {
  onboardMemory?: OnboardMemoryCapability;
  battery?: BatteryCapability;
  dpi?: DpiCapability;
  pollingRate?: PollingRateCapability;
  keymap?: KeymapCapability;
  lighting?: LightingCapability;
  audioInput?: AudioInputCapability;
}

export interface KeyLayoutItem {
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h?: number;
  label: string;
  defaultKeycode: string;
}

export interface MouseButtonItem {
  id: number;
  label: string;
  defaultAction: string;
  x: number;
  y: number;
}

export type DeviceLayout =
  | { type: 'keyboard'; keys: KeyLayoutItem[] }
  | { type: 'mouse'; silhouette: 'symmetrical' | 'ergonomic'; buttons: MouseButtonItem[] };

export interface DeviceDescriptor {
  id: string;
  manifestId?: string | null;
  brand: string;
  model: string;
  category: DeviceCategory;
  protocol: ProtocolId;
  vendorId?: number | null;
  productId?: number | null;
  connected: boolean;
  isVirtual: boolean;
  capabilities: DeviceCapabilities;
  layout?: DeviceLayout | null;
}

export type ChargingStatus = 'discharging' | 'charging' | 'full' | 'fault' | 'unknown';

export interface BatteryState {
  percentage: number;
  status: ChargingStatus;
}

export interface DpiStage {
  dpi: number;
  color: string;
}

export interface MouseButtonBinding {
  id: number;
  action: string;
}

export interface MacroSlot {
  id: number;
  name: string;
  sequence: string;
}

export interface LightingState {
  enabled: boolean;
  effect: string;
  brightness: number;
  speed: number;
  primaryColor: string;
}

export interface AudioInputState {
  gainScalar: number;
  gainDb: number;
  muted: boolean;
  monitoringLevel: number;
  highPassFilter: boolean;
  clipguard: boolean;
  polarPattern?: string | null;
  ledRingEnabled: boolean;
}

export interface DeviceState {
  deviceId: string;
  activeOnboardSlot: number;
  onboardDirty: boolean;
  battery?: BatteryState | null;
  dpiStages?: DpiStage[] | null;
  activeDpiStage?: number | null;
  pollingRateHz?: number | null;
  mouseButtons?: MouseButtonBinding[] | null;
  activeLayer?: number | null;
  keymap?: Record<string, string> | null;
  macros?: MacroSlot[] | null;
  lighting?: LightingState | null;
  audioInput?: AudioInputState | null;
}

export type DeviceCommand =
  | { type: 'setDpiStages'; stages: DpiStage[]; activeIndex: number }
  | { type: 'setPollingRate'; hz: number }
  | { type: 'setMouseButton'; id: number; action: string }
  | { type: 'setKeyBinding'; layer: number; row: number; col: number; keycode: string }
  | { type: 'setActiveLayer'; layer: number }
  | { type: 'setMacro'; slot: MacroSlot }
  | { type: 'setLighting'; lighting: LightingState }
  | {
      type: 'setAudioInput';
      gainScalar?: number;
      muted?: boolean;
      monitoringLevel?: number;
      highPassFilter?: boolean;
      clipguard?: boolean;
      polarPattern?: string;
      ledRingEnabled?: boolean;
    }
  | { type: 'selectOnboardSlot'; slot: number };

export interface PacketLogEntry {
  timestampMs: number;
  deviceId: string;
  protocol: ProtocolId;
  direction: 'tx' | 'rx' | 'info';
  summary: string;
  hexPayload: string;
}

export interface Profile {
  schemaVersion: string;
  id: string;
  name: string;
  deviceId: string;
  appTriggers: string[];
  createdAt: string;
  settings: DeviceState;
}
