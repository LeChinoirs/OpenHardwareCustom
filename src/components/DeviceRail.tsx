import {
  Cpu,
  FolderKanban,
  Keyboard,
  Mic,
  Mouse,
  Power,
  RefreshCw,
  Terminal,
} from 'lucide-react';
import type { DeviceCategory, DeviceDescriptor } from '../types/hardware';

interface DeviceRailProps {
  devices: DeviceDescriptor[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  demoMode: boolean;
  onToggleDemo: () => void;
  daemonMode: boolean;
  onToggleDaemon: () => void;
  onRefresh: () => void;
  onOpenProfiles: () => void;
  onToggleInspector: () => void;
  inspectorOpen: boolean;
  isNativeDesktop: boolean;
}

const CATEGORIES: { key: DeviceCategory; label: string; icon: typeof Keyboard }[] = [
  { key: 'keyboard', label: 'Keyboards', icon: Keyboard },
  { key: 'mouse', label: 'Mice', icon: Mouse },
  { key: 'microphone', label: 'Microphones', icon: Mic },
];

export function DeviceRail({
  devices,
  selectedId,
  onSelect,
  demoMode,
  onToggleDemo,
  daemonMode,
  onToggleDaemon,
  onRefresh,
  onOpenProfiles,
  onToggleInspector,
  inspectorOpen,
  isNativeDesktop,
}: DeviceRailProps) {
  return (
    <aside className="flex h-full w-[268px] shrink-0 flex-col border-r border-[#252932] bg-[#101215]">
      {/* Brand Chassis Header */}
      <div className="flex items-center justify-between border-b border-[#252932] px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded border border-[#363C49] bg-[#16191E]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B] shadow-[0_0_8px_rgba(245,158,11,0.55)]" />
          </div>
          <div>
            <div className="text-[13px] font-semibold tracking-tight text-[#E6E8EC]">
              OpenHardwareCustom
            </div>
            <div className="text-[11px] text-[#6E7685]">
              {isNativeDesktop ? 'Native Rust HID/WASAPI' : 'Browser Demo Workbench'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          title="Rescan connected USB HID & audio devices"
          className="rounded border border-[#252932] bg-[#16191E] p-1.5 text-[#A1A8B5] transition-colors hover:border-[#363C49] hover:text-[#E6E8EC]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Connected Hardware Tree */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        {CATEGORIES.map(({ key, label, icon: Icon }) => {
          const items = devices.filter((d) => d.category === key);
          return (
            <div key={key} className="mb-5">
              <div className="mb-2 flex items-center justify-between px-2">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#8B919E]">
                  <Icon className="h-3.5 w-3.5 text-[#6E7685]" />
                  <span>{label}</span>
                </div>
                <span className="font-telemetry text-[11px] text-[#6E7685]">{items.length}</span>
              </div>

              {items.length === 0 ? (
                <div className="rounded border border-dashed border-[#232730] px-3 py-2 text-[11px] text-[#5B6270]">
                  No {label.toLowerCase()} detected
                </div>
              ) : (
                <div className="space-y-1">
                  {items.map((dev) => {
                    const active = dev.id === selectedId;
                    return (
                      <button
                        key={dev.id}
                        type="button"
                        onClick={() => onSelect(dev.id)}
                        className={`group flex w-full flex-col rounded border px-2.5 py-2 text-left transition-colors ${
                          active
                            ? 'border-[#F59E0B]/60 bg-[#1A1D23] text-[#E6E8EC]'
                            : 'border-transparent bg-transparent text-[#A1A8B5] hover:border-[#252932] hover:bg-[#15181C] hover:text-[#E6E8EC]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="truncate text-[12.5px] font-medium">{dev.model}</span>
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              dev.connected ? 'bg-[#22C55E]' : 'bg-[#6E7685]'
                            }`}
                          />
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-[#6E7685]">
                          <span className="truncate">{dev.brand}</span>
                          <span className="font-telemetry rounded bg-[#1B1E23] px-1.5 py-0.5 text-[10px] text-[#9BA3B0]">
                            {dev.protocol}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Workbench Controls */}
      <div className="space-y-2 border-t border-[#252932] bg-[#0D0F12] p-3">
        <button
          type="button"
          onClick={onOpenProfiles}
          className="flex w-full items-center justify-between rounded border border-[#252932] bg-[#14171C] px-3 py-2 text-[12px] font-medium text-[#D2D6DF] transition-colors hover:border-[#363C49] hover:text-white"
        >
          <span className="flex items-center gap-2">
            <FolderKanban className="h-3.5 w-3.5 text-[#F59E0B]" />
            Profiles & Auto-Switch
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleInspector}
          className={`flex w-full items-center justify-between rounded border px-3 py-2 text-[12px] font-medium transition-colors ${
            inspectorOpen
              ? 'border-[#F59E0B]/50 bg-[#1B1E23] text-[#F59E0B]'
              : 'border-[#252932] bg-[#14171C] text-[#A1A8B5] hover:border-[#363C49] hover:text-[#E6E8EC]'
          }`}
        >
          <span className="flex items-center gap-2">
            <Terminal className="h-3.5 w-3.5" />
            Protocol Inspector
          </span>
          <span className="font-telemetry text-[10px]">{inspectorOpen ? 'OPEN' : 'HID'}</span>
        </button>

        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            onClick={onToggleDemo}
            className={`flex items-center justify-center gap-1.5 rounded border px-2 py-1.5 text-[11px] font-medium transition-colors ${
              demoMode
                ? 'border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#F59E0B]'
                : 'border-[#252932] bg-[#14171C] text-[#6E7685] hover:text-[#A1A8B5]'
            }`}
            title="Show simulated virtual keyboard, mouse, and microphone"
          >
            <Cpu className="h-3 w-3" />
            Demo {demoMode ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={onToggleDaemon}
            className={`flex items-center justify-center gap-1.5 rounded border px-2 py-1.5 text-[11px] font-medium transition-colors ${
              daemonMode
                ? 'border-[#22C55E]/50 bg-[#22C55E]/10 text-[#22C55E]'
                : 'border-[#252932] bg-[#14171C] text-[#8B919E] hover:text-[#E6E8EC]'
            }`}
            title={
              daemonMode
                ? 'Tray Daemon enabled: closing minimizes to system tray for app auto-switching'
                : 'Onboard-First mode: closing quits completely with 0% RAM usage'
            }
          >
            <Power className="h-3 w-3" />
            {daemonMode ? 'Tray On' : '0% Bg'}
          </button>
        </div>
      </div>
    </aside>
  );
}
