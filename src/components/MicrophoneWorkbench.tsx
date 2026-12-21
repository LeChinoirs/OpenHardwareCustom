import { useEffect, useRef, useState } from 'react';
import { Headphones, Lock, Mic, MicOff, ShieldCheck, Sliders, Waves } from 'lucide-react';
import { hardwareBridge } from '../lib/hardwareBridge';
import { linearPeakToDbfs } from '../lib/keycodes';
import type { DeviceCommand, DeviceDescriptor, DeviceState } from '../types/hardware';

interface MicrophoneWorkbenchProps {
  descriptor: DeviceDescriptor;
  state: DeviceState;
  onCommand: (cmd: DeviceCommand) => void;
}

const SEGMENTS = 40;

export function MicrophoneWorkbench({ descriptor, state, onCommand }: MicrophoneWorkbenchProps) {
  const [peak, setPeak] = useState(0);
  const [peakHold, setPeakHold] = useState(0);
  const holdTimerRef = useRef<number>(0);

  const audio = state.audioInput;
  const audioCap = descriptor.capabilities.audioInput;
  const hwControls = audioCap?.hardwareControls ?? [];

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const val = await hardwareBridge.getAudioPeak(descriptor.id);
        if (!active || val == null) return;
        setPeak(val);
        setPeakHold((prev) => {
          if (val >= prev) {
            holdTimerRef.current = Date.now();
            return val;
          }
          if (Date.now() - holdTimerRef.current > 1100) {
            return Math.max(val, prev - 0.04);
          }
          return prev;
        });
      } catch {
        // Ignore transient peak polling errors
      }
    };

    const interval = window.setInterval(poll, 75);
    void poll();
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [descriptor.id]);

  if (!audio) {
    return (
      <div className="rounded-lg border border-[#252932] bg-[#131518] p-6 text-[13px] text-[#8B919E]">
        Audio input state is unavailable for this endpoint.
      </div>
    );
  }

  const dbfs = linearPeakToDbfs(peak);
  const activeSegments = Math.round(((dbfs + 60) / 60) * SEGMENTS);
  const holdSegment = Math.min(
    SEGMENTS - 1,
    Math.max(0, Math.round(((linearPeakToDbfs(peakHold) + 60) / 60) * SEGMENTS))
  );

  return (
    <div className="space-y-6">
      {/* Live Broadcast Peak VU Meter */}
      <div className="rounded-lg border border-[#252932] bg-[#111317] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Waves className="h-4 w-4 text-[#22C55E]" />
            <span className="text-[13px] font-semibold text-[#E6E8EC]">
              Real-Time Input Level (WASAPI Peak Meter)
            </span>
          </div>
          <div className="font-telemetry flex items-center gap-3 text-[12px]">
            <span className={dbfs > -3 ? 'text-[#EF4444]' : 'text-[#22C55E]'}>
              {audio.muted ? 'MUTED' : `${dbfs.toFixed(1)} dBFS`}
            </span>
            <span className="text-[#6E7685]">
              Hold {linearPeakToDbfs(peakHold).toFixed(1)} dB
            </span>
          </div>
        </div>

        <div
          className="grid gap-1 rounded border border-[#232730] bg-[#090A0C] p-2.5"
          style={{ gridTemplateColumns: `repeat(${SEGMENTS}, minmax(0, 1fr))` }}
          aria-label="Live microphone VU peak meter"
        >
          {Array.from({ length: SEGMENTS }, (_, idx) => {
            const ratio = idx / SEGMENTS;
            const lit = !audio.muted && idx < activeSegments;
            const isHold = !audio.muted && peakHold > 0.01 && idx === holdSegment;
            const color =
              ratio > 0.88 ? '#EF4444' : ratio > 0.7 ? '#F59E0B' : '#22C55E';

            return (
              <div
                key={idx}
                className="h-7 rounded-[2px] transition-opacity duration-75"
                style={{
                  backgroundColor: lit || isHold ? color : '#1B1E25',
                  opacity: lit ? 1 : isHold ? 0.9 : 0.75,
                }}
              />
            );
          })}
        </div>

        <div className="font-telemetry mt-2 flex justify-between text-[10px] text-[#6E7685]">
          <span>-60 dB</span>
          <span>-42</span>
          <span>-24</span>
          <span>-12</span>
          <span className="text-[#F59E0B]">-6</span>
          <span className="text-[#EF4444]">0 dBFS</span>
        </div>
      </div>

      {/* Main Input Strip + Hardware Controls */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Gain, Mute & Direct Monitoring */}
        <div className="space-y-5 rounded-lg border border-[#252932] bg-[#131518] p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[14px] font-semibold text-[#E6E8EC]">Input Gain & Mute</div>
              <div className="text-[11px] text-[#6E7685]">
                Writes directly to OS capture endpoint volume
              </div>
            </div>
            <button
              type="button"
              onClick={() => onCommand({ type: 'setAudioInput', muted: !audio.muted })}
              className={`flex items-center gap-2 rounded border px-4 py-2 text-[12px] font-semibold transition-colors ${
                audio.muted
                  ? 'border-[#EF4444] bg-[#EF4444]/15 text-[#FCA5A5]'
                  : 'border-[#22C55E]/50 bg-[#22C55E]/10 text-[#86EFAC]'
              }`}
            >
              {audio.muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {audio.muted ? 'Muted' : 'Live'}
            </button>
          </div>

          <div>
            <div className="mb-1.5 flex items-baseline justify-between">
              <span className="text-[12px] text-[#A1A8B5]">Capture Gain</span>
              <span className="font-telemetry text-[14px] font-semibold text-[#E6E8EC]">
                {Math.round(audio.gainScalar * 100)}%{' '}
                <span className="text-[11px] text-[#8B919E]">
                  ({audio.gainDb >= 0 ? '+' : ''}
                  {audio.gainDb.toFixed(1)} dB)
                </span>
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(audio.gainScalar * 100)}
              onChange={(e) =>
                onCommand({
                  type: 'setAudioInput',
                  gainScalar: Number(e.target.value) / 100,
                })
              }
              className="ohc-slider w-full"
              aria-label="Microphone capture gain"
            />
          </div>

          {audioCap?.hasMonitoring && (
            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="flex items-center gap-1.5 text-[12px] text-[#A1A8B5]">
                  <Headphones className="h-3.5 w-3.5 text-[#8B919E]" />
                  Direct Monitoring (Sidetone)
                </span>
                <span className="font-telemetry text-[12px] text-[#E6E8EC]">
                  {Math.round(audio.monitoringLevel * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audio.monitoringLevel * 100)}
                onChange={(e) =>
                  onCommand({
                    type: 'setAudioInput',
                    monitoringLevel: Number(e.target.value) / 100,
                  })
                }
                className="ohc-slider w-full"
                aria-label="Microphone monitoring level"
              />
            </div>
          )}
        </div>

        {/* USB Hardware Controls (when declared in device manifest) */}
        <div className="space-y-4 rounded-lg border border-[#252932] bg-[#131518] p-5">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[#F59E0B]" />
            <div className="text-[14px] font-semibold text-[#E6E8EC]">Hardware Features</div>
          </div>

          {hwControls.length === 0 ? (
            <p className="text-[12px] leading-relaxed text-[#8B919E]">
              This microphone uses universal Windows WASAPI controls. If your USB microphone
              exposes extra hardware switches (High-Pass Filter, Polar Pattern, LED Ring), add a
              manifest under <code className="font-telemetry text-[#E6E8EC]">devices/</code>.
            </p>
          ) : (
            <div className="space-y-3">
              {hwControls.includes('high_pass_filter') && (
                <div className="flex items-center justify-between rounded border border-[#252932] bg-[#0F1115] px-3.5 py-2.5">
                  <div>
                    <div className="text-[12.5px] font-medium text-[#E6E8EC]">
                      High-Pass Filter (80 Hz)
                    </div>
                    <div className="text-[11px] text-[#6E7685]">
                      Cuts desk rumble and AC hum at the capsule preamp
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onCommand({
                        type: 'setAudioInput',
                        highPassFilter: !audio.highPassFilter,
                      })
                    }
                    className={`rounded border px-3 py-1 text-[11px] font-semibold ${
                      audio.highPassFilter
                        ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                        : 'border-[#2E3440] bg-[#181B21] text-[#8B919E]'
                    }`}
                  >
                    {audio.highPassFilter ? 'ON' : 'OFF'}
                  </button>
                </div>
              )}

              {hwControls.includes('clipguard') && (
                <div className="flex items-center justify-between rounded border border-[#252932] bg-[#0F1115] px-3.5 py-2.5">
                  <div>
                    <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#E6E8EC]">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#22C55E]" />
                      Hardware Limiter / Clipguard
                    </div>
                    <div className="text-[11px] text-[#6E7685]">
                      Prevents ADC clipping during sudden loud peaks
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onCommand({ type: 'setAudioInput', clipguard: !audio.clipguard })
                    }
                    className={`rounded border px-3 py-1 text-[11px] font-semibold ${
                      audio.clipguard
                        ? 'border-[#22C55E] bg-[#22C55E]/15 text-[#22C55E]'
                        : 'border-[#2E3440] bg-[#181B21] text-[#8B919E]'
                    }`}
                  >
                    {audio.clipguard ? 'ACTIVE' : 'OFF'}
                  </button>
                </div>
              )}

              {hwControls.includes('polar_pattern') && audioCap?.polarPatterns && (
                <div className="rounded border border-[#252932] bg-[#0F1115] p-3.5">
                  <div className="mb-2 text-[12px] font-medium text-[#A1A8B5]">Polar Pattern</div>
                  <div className="flex flex-wrap gap-1.5">
                    {audioCap.polarPatterns.map((pattern) => (
                      <button
                        key={pattern}
                        type="button"
                        onClick={() =>
                          onCommand({ type: 'setAudioInput', polarPattern: pattern })
                        }
                        className={`rounded border px-3 py-1.5 text-[11.5px] font-medium ${
                          audio.polarPattern === pattern
                            ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                            : 'border-[#252932] bg-[#181B21] text-[#A1A8B5] hover:text-white'
                        }`}
                      >
                        {pattern}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {hwControls.includes('led_ring') && (
                <div className="flex items-center justify-between rounded border border-[#252932] bg-[#0F1115] px-3.5 py-2.5">
                  <div className="text-[12.5px] font-medium text-[#E6E8EC]">
                    Status LED Ring
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onCommand({
                        type: 'setAudioInput',
                        ledRingEnabled: !audio.ledRingEnabled,
                      })
                    }
                    className={`rounded border px-3 py-1 text-[11px] font-semibold ${
                      audio.ledRingEnabled
                        ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                        : 'border-[#2E3440] bg-[#181B21] text-[#8B919E]'
                    }`}
                  >
                    {audio.ledRingEnabled ? 'LIT' : 'DIM'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* V2 Software DSP Roadmap Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-[#2C313C] bg-[#101216] px-5 py-4">
        <div className="flex items-center gap-3">
          <Lock className="h-4 w-4 text-[#6E7685]" />
          <div>
            <div className="text-[13px] font-medium text-[#C8CDD6]">
              Software DSP Rack — Scheduled for V2
            </div>
            <div className="text-[11.5px] text-[#6E7685]">
              Parametric EQ, Noise Gate, Compressor, and local RNNoise suppression via Windows APO &
              PipeWire without third-party audio bloatware.
            </div>
          </div>
        </div>
        <span className="font-telemetry rounded border border-[#2B303B] bg-[#171A20] px-2.5 py-1 text-[11px] text-[#8B919E]">
          ROADMAP V2
        </span>
      </div>
    </div>
  );
}
