import { Trash2, X } from 'lucide-react';
import type { PacketLogEntry } from '../types/hardware';

interface ProtocolInspectorDrawerProps {
  open: boolean;
  logs: PacketLogEntry[];
  onClear: () => void;
  onClose: () => void;
}

export function ProtocolInspectorDrawer({
  open,
  logs,
  onClear,
  onClose,
}: ProtocolInspectorDrawerProps) {
  if (!open) return null;

  return (
    <section
      aria-label="Live Protocol Packet Inspector"
      className="flex h-[210px] shrink-0 flex-col border-t border-[#252932] bg-[#0B0C0F]"
    >
      <div className="flex items-center justify-between border-b border-[#252932] bg-[#111317] px-4 py-2">
        <div className="flex items-center gap-3">
          <span className="text-[12px] font-semibold text-[#E6E8EC]">
            Live Protocol Inspector
          </span>
          <span className="font-telemetry text-[11px] text-[#6E7685]">
            {logs.length} frame{logs.length === 1 ? '' : 's'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClear}
            className="flex items-center gap-1 rounded border border-[#252932] bg-[#171A20] px-2.5 py-1 text-[11px] text-[#8B919E] hover:text-white"
          >
            <Trash2 className="h-3 w-3" />
            Clear
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[#8B919E] hover:text-white"
            aria-label="Close protocol inspector"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="font-telemetry flex-1 overflow-y-auto p-3 text-[11.5px]">
        {logs.length === 0 ? (
          <div className="text-[#5B6270]">
            Waiting for USB HID / WASAPI frames. Adjust DPI, remap a key, or move mic gain to see
            live wire packets.
          </div>
        ) : (
          <div className="space-y-1">
            {[...logs].reverse().map((entry, idx) => {
              const time = new Date(entry.timestampMs).toLocaleTimeString([], {
                hour12: false,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              });
              const dirColor =
                entry.direction === 'tx'
                  ? 'text-[#F59E0B]'
                  : entry.direction === 'rx'
                    ? 'text-[#22C55E]'
                    : 'text-[#38BDF8]';

              return (
                <div
                  key={`${entry.timestampMs}-${idx}`}
                  className="grid grid-cols-[68px_36px_78px_1fr_auto] items-center gap-2 rounded px-2 py-1 hover:bg-[#14171D]"
                >
                  <span className="text-[#5B6270]">{time}</span>
                  <span className={`font-semibold uppercase ${dirColor}`}>
                    {entry.direction}
                  </span>
                  <span className="text-[#8B919E]">{entry.protocol}</span>
                  <span className="truncate text-[#D2D6DF]">{entry.summary}</span>
                  <span className="rounded bg-[#161920] px-2 py-0.5 text-[10.5px] text-[#9BA3B0]">
                    {entry.hexPayload}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
