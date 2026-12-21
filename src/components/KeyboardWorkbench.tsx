import { useState } from 'react';
import { Keyboard, Layers, Lightbulb, Play, Plus } from 'lucide-react';
import { formatKeycodeShort, KEYCODE_OPTIONS } from '../lib/keycodes';
import type {
  DeviceCommand,
  DeviceDescriptor,
  DeviceState,
  KeyLayoutItem,
} from '../types/hardware';

interface KeyboardWorkbenchProps {
  descriptor: DeviceDescriptor;
  state: DeviceState;
  onCommand: (cmd: DeviceCommand) => void;
}

const KEY_UNIT = 52;
const KEY_GAP = 4;

export function KeyboardWorkbench({ descriptor, state, onCommand }: KeyboardWorkbenchProps) {
  const [activeTab, setActiveTab] = useState<'keymap' | 'lighting' | 'macros'>('keymap');
  const [selectedKey, setSelectedKey] = useState<KeyLayoutItem | null>(() =>
    descriptor.layout?.type === 'keyboard' ? descriptor.layout.keys[0] ?? null : null
  );
  const [keycodeGroup, setKeycodeGroup] = useState<string>('Basic');
  const [newMacroName, setNewMacroName] = useState('');
  const [newMacroSeq, setNewMacroSeq] = useState('');

  const activeLayer = state.activeLayer ?? 0;
  const layersCount = descriptor.capabilities.keymap?.layers ?? 4;
  const keys = descriptor.layout?.type === 'keyboard' ? descriptor.layout.keys : [];
  const lighting = state.lighting;

  const maxX = keys.reduce((acc, k) => Math.max(acc, k.x + k.w), 16.25);
  const maxY = keys.reduce((acc, k) => Math.max(acc, k.y + (k.h ?? 1)), 6.25);

  const getActiveKeycode = (k: KeyLayoutItem) => {
    const override = state.keymap?.[`${activeLayer}:${k.row}:${k.col}`];
    if (override) return override;
    if (activeLayer === 0) return k.defaultKeycode;
    return 'KC_TRNS';
  };

  const assignKeycode = (keycode: string) => {
    if (!selectedKey) return;
    onCommand({
      type: 'setKeyBinding',
      layer: activeLayer,
      row: selectedKey.row,
      col: selectedKey.col,
      keycode,
    });
  };

  const addMacro = () => {
    if (!newMacroName.trim() || !newMacroSeq.trim()) return;
    const nextId = (state.macros?.length ?? 0);
    onCommand({
      type: 'setMacro',
      slot: {
        id: nextId,
        name: newMacroName.trim(),
        sequence: newMacroSeq.trim(),
      },
    });
    setNewMacroName('');
    setNewMacroSeq('');
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation + Layer Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252932] pb-3">
        <div className="flex items-center gap-1 rounded border border-[#252932] bg-[#131518] p-1">
          {[
            { id: 'keymap', label: 'Keymap', icon: Keyboard },
            { id: 'lighting', label: 'RGB Matrix', icon: Lightbulb },
            { id: 'macros', label: 'Macros', icon: Play },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id as typeof activeTab)}
              className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-[12px] font-medium transition-colors ${
                activeTab === id
                  ? 'bg-[#22262E] text-[#E6E8EC]'
                  : 'text-[#8B919E] hover:text-[#E6E8EC]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 text-[12px] text-[#8B919E]">
            <Layers className="h-3.5 w-3.5" />
            Layer
          </span>
          <div className="flex items-center gap-1">
            {Array.from({ length: layersCount }, (_, layerIdx) => (
              <button
                key={layerIdx}
                type="button"
                onClick={() => onCommand({ type: 'setActiveLayer', layer: layerIdx })}
                className={`font-telemetry h-7 w-7 rounded border text-[12px] font-medium transition-colors ${
                  activeLayer === layerIdx
                    ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                    : 'border-[#252932] bg-[#131518] text-[#8B919E] hover:border-[#363C49] hover:text-[#E6E8EC]'
                }`}
              >
                {layerIdx}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Mechanical Keyboard Deck SVG */}
      {keys.length > 0 && (
        <div className="rounded-lg border border-[#252932] bg-[#111317] p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[12px] text-[#8B919E]">
              Click any key to inspect or remap on Layer{' '}
              <span className="font-telemetry text-[#E6E8EC]">{activeLayer}</span>
            </span>
            {lighting?.enabled && (
              <span className="flex items-center gap-2 text-[11px] text-[#8B919E]">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{
                    backgroundColor: lighting.primaryColor,
                    opacity: Math.max(0.25, lighting.brightness / 100),
                  }}
                />
                {lighting.effect} · <span className="font-telemetry">{lighting.brightness}%</span>
              </span>
            )}
          </div>

          <div className="overflow-x-auto pb-1">
            <svg
              viewBox={`0 0 ${maxX * KEY_UNIT + 24} ${maxY * KEY_UNIT + 24}`}
              className="mx-auto w-full max-w-[920px] select-none"
              role="img"
              aria-label={`${descriptor.brand} ${descriptor.model} interactive keyboard layout`}
            >
              {/* Machined aluminum keyboard case frame */}
              <rect
                x={2}
                y={2}
                width={maxX * KEY_UNIT + 20}
                height={maxY * KEY_UNIT + 20}
                rx={10}
                fill="#0A0B0E"
                stroke="#2B303B"
                strokeWidth={1.5}
              />

              {keys.map((k) => {
                const px = 12 + k.x * KEY_UNIT;
                const py = 12 + k.y * KEY_UNIT;
                const pw = k.w * KEY_UNIT - KEY_GAP;
                const ph = (k.h ?? 1) * KEY_UNIT - KEY_GAP;
                const activeCode = getActiveKeycode(k);
                const isSelected =
                  selectedKey?.row === k.row && selectedKey?.col === k.col;
                const isModified = Boolean(state.keymap?.[`${activeLayer}:${k.row}:${k.col}`]);

                return (
                  <g
                    key={`${k.row}-${k.col}`}
                    onClick={() => setSelectedKey(k)}
                    className="cursor-pointer"
                  >
                    {/* Subtle per-key RGB underglow */}
                    {lighting?.enabled && (
                      <rect
                        x={px + 1}
                        y={py + 1}
                        width={pw - 2}
                        height={ph - 2}
                        rx={5}
                        fill="none"
                        stroke={lighting.primaryColor}
                        strokeOpacity={(lighting.brightness / 100) * 0.45}
                        strokeWidth={2}
                      />
                    )}

                    {/* Outer keycap skirt */}
                    <rect
                      x={px}
                      y={py}
                      width={pw}
                      height={ph}
                      rx={5}
                      fill={isSelected ? '#2A2215' : '#181B21'}
                      stroke={
                        isSelected
                          ? '#F59E0B'
                          : isModified
                            ? '#38BDF8'
                            : '#2E3440'
                      }
                      strokeWidth={isSelected ? 1.8 : 1}
                    />

                    {/* Keycap top dish */}
                    <rect
                      x={px + 4}
                      y={py + 3}
                      width={pw - 8}
                      height={ph - 9}
                      rx={3}
                      fill={isSelected ? '#332818' : '#1F232B'}
                    />

                    {/* Primary Legend */}
                    <text
                      x={px + pw / 2}
                      y={py + ph / 2 - 1}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={
                        isSelected
                          ? '#FDE68A'
                          : activeCode === 'KC_TRNS'
                            ? '#5B6270'
                            : '#E6E8EC'
                      }
                      fontSize={pw < 52 ? 10.5 : 11}
                      fontWeight={600}
                      fontFamily="var(--font-sans)"
                    >
                      {formatKeycodeShort(activeCode)}
                    </text>

                    {/* Matrix coordinate micro-index on selected key */}
                    {isSelected && (
                      <text
                        x={px + pw - 6}
                        y={py + ph - 5}
                        textAnchor="end"
                        fill="#F59E0B"
                        fontSize={8}
                        fontFamily="var(--font-mono)"
                      >
                        {k.row},{k.col}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}

      {/* Active Tab Panel */}
      {activeTab === 'keymap' && (
        <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
          {/* Selected Key Inspector */}
          <div className="rounded-lg border border-[#252932] bg-[#131518] p-4">
            <div className="text-[12px] font-medium text-[#8B919E]">Selected Key</div>
            {selectedKey ? (
              <div className="mt-3 space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-[18px] font-semibold text-[#E6E8EC]">
                    {formatKeycodeShort(getActiveKeycode(selectedKey))}
                  </span>
                  <span className="font-telemetry text-[11px] text-[#F59E0B]">
                    {getActiveKeycode(selectedKey)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 rounded border border-[#252932] bg-[#0D0F12] p-2.5 text-[11px]">
                  <div>
                    <div className="text-[#6E7685]">Matrix</div>
                    <div className="font-telemetry text-[#E6E8EC]">
                      R{selectedKey.row} · C{selectedKey.col}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#6E7685]">Default</div>
                    <div className="font-telemetry text-[#A1A8B5]">
                      {selectedKey.defaultKeycode}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => assignKeycode(selectedKey.defaultKeycode)}
                  className="w-full rounded border border-[#2C313C] bg-[#191C22] py-1.5 text-[12px] text-[#C8CDD6] hover:border-[#3E4554] hover:text-white"
                >
                  Reset to Default ({selectedKey.label})
                </button>
              </div>
            ) : (
              <p className="mt-2 text-[12px] text-[#6E7685]">
                Select any key on the deck above to assign a QMK/VIA keycode.
              </p>
            )}
          </div>

          {/* QMK Keycode Palette */}
          <div className="rounded-lg border border-[#252932] bg-[#131518] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#E6E8EC]">
                Assign QMK / VIA Keycode
              </span>
              <div className="flex flex-wrap gap-1">
                {['Basic', 'Modifiers', 'Navigation', 'Media', 'Layers', 'Macros'].map((grp) => (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => setKeycodeGroup(grp)}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      keycodeGroup === grp
                        ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                        : 'text-[#8B919E] hover:bg-[#1C2028] hover:text-[#E6E8EC]'
                    }`}
                  >
                    {grp}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
              {KEYCODE_OPTIONS.filter((k) => k.group === keycodeGroup).map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  disabled={!selectedKey}
                  onClick={() => assignKeycode(opt.code)}
                  title={`${opt.description} (${opt.code})`}
                  className="flex flex-col items-start rounded border border-[#252932] bg-[#181B21] px-2.5 py-2 text-left transition-colors hover:border-[#F59E0B]/60 hover:bg-[#20242D] disabled:opacity-40"
                >
                  <span className="text-[12px] font-semibold text-[#E6E8EC]">
                    {opt.shortLabel}
                  </span>
                  <span className="font-telemetry mt-0.5 text-[10px] text-[#6E7685]">
                    {opt.code}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'lighting' && lighting && (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-4 rounded-lg border border-[#252932] bg-[#131518] p-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[13px] font-medium text-[#E6E8EC]">RGB Matrix Backlight</div>
                <div className="text-[11px] text-[#6E7685]">
                  Writes directly to VIA Custom Channel 0x03
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onCommand({
                    type: 'setLighting',
                    lighting: { ...lighting, enabled: !lighting.enabled },
                  })
                }
                className={`rounded border px-3 py-1 text-[12px] font-medium ${
                  lighting.enabled
                    ? 'border-[#22C55E]/50 bg-[#22C55E]/10 text-[#22C55E]'
                    : 'border-[#2E3440] bg-[#181B21] text-[#8B919E]'
                }`}
              >
                {lighting.enabled ? 'Enabled' : 'Off'}
              </button>
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-[12px]">
                <span className="text-[#A1A8B5]">Brightness</span>
                <span className="font-telemetry text-[#E6E8EC]">{lighting.brightness}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={lighting.brightness}
                onChange={(e) =>
                  onCommand({
                    type: 'setLighting',
                    lighting: { ...lighting, brightness: Number(e.target.value) },
                  })
                }
                className="ohc-slider w-full"
              />
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-[12px]">
                <span className="text-[#A1A8B5]">Effect Speed</span>
                <span className="font-telemetry text-[#E6E8EC]">{lighting.speed}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={lighting.speed}
                onChange={(e) =>
                  onCommand({
                    type: 'setLighting',
                    lighting: { ...lighting, speed: Number(e.target.value) },
                  })
                }
                className="ohc-slider w-full"
              />
            </div>
          </div>

          <div className="space-y-4 rounded-lg border border-[#252932] bg-[#131518] p-5">
            <div>
              <div className="mb-2 text-[12px] font-medium text-[#A1A8B5]">Effect Mode</div>
              <div className="flex flex-wrap gap-1.5">
                {(descriptor.capabilities.lighting?.effects ?? ['Static', 'Breathing', 'Off']).map(
                  (effect) => (
                    <button
                      key={effect}
                      type="button"
                      onClick={() =>
                        onCommand({
                          type: 'setLighting',
                          lighting: { ...lighting, effect, enabled: effect !== 'Off' },
                        })
                      }
                      className={`rounded border px-3 py-1.5 text-[12px] transition-colors ${
                        lighting.effect === effect
                          ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                          : 'border-[#252932] bg-[#181B21] text-[#A1A8B5] hover:text-[#E6E8EC]'
                      }`}
                    >
                      {effect}
                    </button>
                  )
                )}
              </div>
            </div>

            <div>
              <div className="mb-2 text-[12px] font-medium text-[#A1A8B5]">Primary Color</div>
              <div className="flex items-center gap-2">
                {['#F59E0B', '#E6E8EC', '#38BDF8', '#22C55E', '#F43F5E', '#A855F7'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() =>
                      onCommand({
                        type: 'setLighting',
                        lighting: { ...lighting, primaryColor: hex },
                      })
                    }
                    className={`h-7 w-7 rounded border-2 ${
                      lighting.primaryColor.toLowerCase() === hex.toLowerCase()
                        ? 'border-white scale-105'
                        : 'border-transparent'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Select color ${hex}`}
                  />
                ))}
                <input
                  type="color"
                  value={lighting.primaryColor}
                  onChange={(e) =>
                    onCommand({
                      type: 'setLighting',
                      lighting: { ...lighting, primaryColor: e.target.value },
                    })
                  }
                  className="ml-1 h-7 w-9 cursor-pointer rounded border border-[#2C313C] bg-transparent"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'macros' && (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-2.5 rounded-lg border border-[#252932] bg-[#131518] p-4">
            <div className="text-[12px] font-medium text-[#E6E8EC]">Stored Macro Slots</div>
            {(state.macros ?? []).map((slot) => (
              <div
                key={slot.id}
                className="flex items-center justify-between rounded border border-[#252932] bg-[#0E1014] px-3 py-2.5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-telemetry rounded bg-[#1F232B] px-1.5 py-0.5 text-[10px] text-[#F59E0B]">
                      MACRO({slot.id})
                    </span>
                    <span className="text-[12.5px] font-medium text-[#E6E8EC]">{slot.name}</span>
                  </div>
                  <div className="font-telemetry mt-1 text-[11px] text-[#6E7685]">
                    {slot.sequence}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3 rounded-lg border border-[#252932] bg-[#131518] p-4">
            <div className="text-[12px] font-medium text-[#E6E8EC]">New Onboard Macro</div>
            <input
              type="text"
              placeholder="Macro name (e.g. Deploy Build)"
              value={newMacroName}
              onChange={(e) => setNewMacroName(e.target.value)}
              className="w-full rounded border border-[#2C313C] bg-[#0D0F12] px-3 py-2 text-[12.5px] text-[#E6E8EC] outline-none focus:border-[#F59E0B]"
            />
            <input
              type="text"
              placeholder="Key sequence (e.g. {LCTL+LSFT+B})"
              value={newMacroSeq}
              onChange={(e) => setNewMacroSeq(e.target.value)}
              className="font-telemetry w-full rounded border border-[#2C313C] bg-[#0D0F12] px-3 py-2 text-[12px] text-[#E6E8EC] outline-none focus:border-[#F59E0B]"
            />
            <button
              type="button"
              onClick={addMacro}
              className="flex items-center gap-1.5 rounded bg-[#F59E0B] px-3.5 py-1.5 text-[12px] font-semibold text-[#0C0D0F] hover:bg-[#FBBF24]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Macro Slot
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
