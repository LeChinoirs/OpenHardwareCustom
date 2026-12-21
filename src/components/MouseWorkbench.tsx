import { useState } from 'react';
import { BatteryCharging, BatteryMedium, Gauge, Plus, Trash2, Zap } from 'lucide-react';
import { MOUSE_ACTIONS } from '../lib/keycodes';
import type { DeviceCommand, DeviceDescriptor, DeviceState } from '../types/hardware';

interface MouseWorkbenchProps {
  descriptor: DeviceDescriptor;
  state: DeviceState;
  onCommand: (cmd: DeviceCommand) => void;
}

const STAGE_PALETTE = ['#38BDF8', '#F59E0B', '#22C55E', '#F43F5E', '#A855F7'];

export function MouseWorkbench({ descriptor, state, onCommand }: MouseWorkbenchProps) {
  const buttons = descriptor.layout?.type === 'mouse' ? descriptor.layout.buttons : [];
  const [selectedButtonId, setSelectedButtonId] = useState<number>(buttons[0]?.id ?? 1);

  const dpiCap = descriptor.capabilities.dpi;
  const pollingCap = descriptor.capabilities.pollingRate;
  const stages = state.dpiStages ?? [{ dpi: 800, color: '#F59E0B' }];
  const activeStageIndex = Math.min(state.activeDpiStage ?? 0, stages.length - 1);
  const activeStage = stages[activeStageIndex] ?? stages[0];
  const pollingHz = state.pollingRateHz ?? pollingCap?.defaultHz ?? 1000;
  const latencyMs = (1000 / pollingHz).toFixed(pollingHz >= 2000 ? 3 : 1);

  const updateStageDpi = (index: number, dpi: number) => {
    const min = dpiCap?.min ?? 100;
    const max = dpiCap?.max ?? 32000;
    const step = dpiCap?.step ?? 50;
    const snapped = Math.round(Math.max(min, Math.min(max, dpi)) / step) * step;
    const next = stages.map((s, i) => (i === index ? { ...s, dpi: snapped } : s));
    onCommand({ type: 'setDpiStages', stages: next, activeIndex: index });
  };

  const addDpiStage = () => {
    const maxStages = dpiCap?.maxStages ?? 5;
    if (stages.length >= maxStages) return;
    const nextDpi = Math.min(dpiCap?.max ?? 32000, (stages[stages.length - 1]?.dpi ?? 800) + 400);
    const next = [
      ...stages,
      { dpi: nextDpi, color: STAGE_PALETTE[stages.length % STAGE_PALETTE.length] },
    ];
    onCommand({ type: 'setDpiStages', stages: next, activeIndex: next.length - 1 });
  };

  const removeDpiStage = (index: number) => {
    if (stages.length <= 1) return;
    const next = stages.filter((_, i) => i !== index);
    onCommand({
      type: 'setDpiStages',
      stages: next,
      activeIndex: Math.min(activeStageIndex, next.length - 1),
    });
  };

  const currentButtonBinding =
    state.mouseButtons?.find((b) => b.id === selectedButtonId)?.action ??
    buttons.find((b) => b.id === selectedButtonId)?.defaultAction ??
    'Left Click';

  return (
    <div className="grid gap-6 xl:grid-cols-[340px_1fr]">
      {/* Interactive Top-Down Mouse Schematic */}
      <div className="flex flex-col rounded-lg border border-[#252932] bg-[#111317] p-5">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium text-[#A1A8B5]">Button Schematic</span>
          {state.battery && (
            <div className="font-telemetry flex items-center gap-1.5 text-[12px] text-[#22C55E]">
              {state.battery.status === 'charging' ? (
                <BatteryCharging className="h-4 w-4" />
              ) : (
                <BatteryMedium className="h-4 w-4" />
              )}
              {state.battery.percentage}%
            </div>
          )}
        </div>

        <svg
          viewBox="0 0 200 280"
          className="mx-auto my-3 h-[285px] w-full max-w-[230px] select-none"
          role="img"
          aria-label={`${descriptor.brand} ${descriptor.model} interactive mouse layout`}
        >
          {/* Outer machined mouse silhouette */}
          <path
            d="M 100 18 C 145 18 164 56 164 115 C 164 185 154 256 100 256 C 46 256 36 185 36 115 C 36 56 55 18 100 18 Z"
            fill="#161920"
            stroke="#323846"
            strokeWidth={2}
          />
          {/* Left / Right button split seam */}
          <line x1={100} y1={19} x2={100} y2={102} stroke="#282E3A" strokeWidth={1.5} />
          <path d="M 38 102 Q 100 112 162 102" fill="none" stroke="#282E3A" strokeWidth={1.5} />
          {/* Scroll wheel */}
          <rect
            x={92}
            y={50}
            width={16}
            height={36}
            rx={6}
            fill="#0C0D0F"
            stroke={activeStage.color}
            strokeWidth={1.5}
          />

          {/* Interactive Button Hotspots from JSON layout */}
          {buttons.map((btn) => {
            const cx = btn.x * 2;
            const cy = btn.y * 2.6;
            const selected = btn.id === selectedButtonId;
            return (
              <g
                key={btn.id}
                onClick={() => setSelectedButtonId(btn.id)}
                className="cursor-pointer"
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={selected ? 14 : 11}
                  fill={selected ? '#F59E0B' : '#1E222B'}
                  stroke={selected ? '#FDE68A' : '#4B5364'}
                  strokeWidth={1.5}
                />
                <text
                  x={cx}
                  y={cy + 0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={selected ? '#0C0D0F' : '#E6E8EC'}
                  fontSize={10}
                  fontWeight={700}
                  fontFamily="var(--font-mono)"
                >
                  {btn.id}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Selected Button Remapper */}
        <div className="mt-auto rounded border border-[#252932] bg-[#0D0F12] p-3">
          <div className="mb-2 flex items-center justify-between text-[11px]">
            <span className="text-[#8B919E]">
              Button #{selectedButtonId} (
              {buttons.find((b) => b.id === selectedButtonId)?.label ?? 'Input'})
            </span>
            <span className="font-telemetry text-[#F59E0B]">{currentButtonBinding}</span>
          </div>
          <select
            value={currentButtonBinding}
            onChange={(e) =>
              onCommand({
                type: 'setMouseButton',
                id: selectedButtonId,
                action: e.target.value,
              })
            }
            className="w-full rounded border border-[#2C313C] bg-[#16191F] px-2.5 py-1.5 text-[12px] text-[#E6E8EC] outline-none focus:border-[#F59E0B]"
          >
            {MOUSE_ACTIONS.map((action) => (
              <option key={action} value={action}>
                {action}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Right Calibration Column: DPI Ladder + Polling Rate + Onboard Slots */}
      <div className="space-y-5">
        {/* DPI Calibration Card */}
        <div className="rounded-lg border border-[#252932] bg-[#131518] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gauge className="h-4 w-4 text-[#F59E0B]" />
              <h2 className="text-[14px] font-semibold text-[#E6E8EC]">Sensor DPI Stages</h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-telemetry text-[22px] font-semibold text-[#F59E0B]">
                {activeStage.dpi} <span className="text-[12px] text-[#8B919E]">DPI</span>
              </span>
              {stages.length < (dpiCap?.maxStages ?? 5) && (
                <button
                  type="button"
                  onClick={addDpiStage}
                  className="flex items-center gap-1 rounded border border-[#2E3440] bg-[#191D24] px-2.5 py-1 text-[11px] font-medium text-[#D2D6DF] hover:border-[#F59E0B]/60 hover:text-white"
                >
                  <Plus className="h-3 w-3" />
                  Add Stage
                </button>
              )}
            </div>
          </div>

          {/* Stage Selector Pills */}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {stages.map((stage, idx) => {
              const isActive = idx === activeStageIndex;
              return (
                <div
                  key={idx}
                  className={`relative flex flex-col rounded border transition-colors ${
                    isActive
                      ? 'border-[#F59E0B] bg-[#1E1C16]'
                      : 'border-[#252932] bg-[#171A20] hover:border-[#363C49]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      onCommand({ type: 'setDpiStages', stages, activeIndex: idx })
                    }
                    className="flex w-full flex-col px-3 py-2 text-left"
                  >
                    <span className="flex items-center gap-1.5 text-[11px] text-[#8B919E]">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: stage.color }}
                      />
                      S{idx + 1}
                    </span>
                    <span className="font-telemetry mt-1 text-[14px] font-semibold text-[#E6E8EC]">
                      {stage.dpi}
                    </span>
                  </button>
                  {stages.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeDpiStage(idx)}
                      className="absolute right-2 top-2 rounded p-0.5 text-[#5B6270] hover:text-[#EF4444]"
                      aria-label={`Remove DPI stage ${idx + 1}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Precision Slider + Direct Step Input */}
          <div className="mt-5 space-y-2">
            <input
              type="range"
              min={dpiCap?.min ?? 100}
              max={dpiCap?.max ?? 32000}
              step={dpiCap?.step ?? 50}
              value={activeStage.dpi}
              onChange={(e) => updateStageDpi(activeStageIndex, Number(e.target.value))}
              className="ohc-slider w-full"
              aria-label="Active stage DPI"
            />
            <div className="font-telemetry flex justify-between text-[11px] text-[#6E7685]">
              <span>{dpiCap?.min ?? 100} DPI</span>
              <span>Step {dpiCap?.step ?? 50}</span>
              <span>{(dpiCap?.max ?? 32000).toLocaleString()} DPI</span>
            </div>
          </div>
        </div>

        {/* Polling Rate Segmented Bar */}
        {pollingCap && (
          <div className="rounded-lg border border-[#252932] bg-[#131518] p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-[#F59E0B]" />
                <h2 className="text-[14px] font-semibold text-[#E6E8EC]">USB Report Rate</h2>
              </div>
              <span className="font-telemetry text-[12px] text-[#A1A8B5]">
                {pollingHz} Hz · <span className="text-[#22C55E]">{latencyMs} ms</span>
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {pollingCap.supportedHz.map((hz) => (
                <button
                  key={hz}
                  type="button"
                  onClick={() => onCommand({ type: 'setPollingRate', hz })}
                  className={`font-telemetry rounded border py-2 text-[12px] font-medium transition-colors ${
                    pollingHz === hz
                      ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                      : 'border-[#252932] bg-[#181B21] text-[#A1A8B5] hover:border-[#363C49] hover:text-[#E6E8EC]'
                  }`}
                >
                  {hz >= 1000 ? `${hz / 1000}k` : hz}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Onboard Memory Slots */}
        {descriptor.capabilities.onboardMemory?.supported && (
          <div className="rounded-lg border border-[#252932] bg-[#131518] p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-[13px] font-semibold text-[#E6E8EC]">
                  Onboard Hardware Memory Slots
                </h2>
                <p className="text-[11px] text-[#6E7685]">
                  Stored directly inside mouse flash — persists even when OpenHardwareCustom is closed.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {Array.from(
                { length: descriptor.capabilities.onboardMemory.profileSlots },
                (_, slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => onCommand({ type: 'selectOnboardSlot', slot })}
                    className={`font-telemetry rounded border px-3.5 py-1.5 text-[12px] transition-colors ${
                      state.activeOnboardSlot === slot
                        ? 'border-[#22C55E] bg-[#22C55E]/10 text-[#22C55E]'
                        : 'border-[#252932] bg-[#181B21] text-[#A1A8B5] hover:text-white'
                    }`}
                  >
                    Slot {slot + 1}
                  </button>
                )
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
