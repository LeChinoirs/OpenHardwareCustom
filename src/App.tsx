import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, HardDriveDownload, ShieldAlert } from 'lucide-react';
import { DeviceRail } from './components/DeviceRail';
import { GenericDeviceFallback } from './components/GenericDeviceFallback';
import { KeyboardWorkbench } from './components/KeyboardWorkbench';
import { MicrophoneWorkbench } from './components/MicrophoneWorkbench';
import { MouseWorkbench } from './components/MouseWorkbench';
import { ProfileDrawer } from './components/ProfileDrawer';
import { ProtocolInspectorDrawer } from './components/ProtocolInspectorDrawer';
import { hardwareBridge } from './lib/hardwareBridge';
import { formatVidPid } from './lib/keycodes';
import type {
  DeviceCommand,
  DeviceDescriptor,
  DeviceState,
  PacketLogEntry,
  Profile,
} from './types/hardware';

export function App() {
  const [devices, setDevices] = useState<DeviceDescriptor[]>([]);
  const [initialized, setInitialized] = useState<boolean>(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deviceState, setDeviceState] = useState<DeviceState | null>(null);
  const [demoMode, setDemoMode] = useState<boolean>(true);
  const [daemonMode, setDaemonMode] = useState<boolean>(false);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [profilesOpen, setProfilesOpen] = useState<boolean>(false);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(false);
  const [packetLogs, setPacketLogs] = useState<PacketLogEntry[]>([]);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [justCommitted, setJustCommitted] = useState<boolean>(false);

  const syncLogs = useCallback(async () => {
    try {
      const logs = await hardwareBridge.getPacketLogs();
      setPacketLogs(logs);
    } catch {
      // Non-fatal
    }
  }, []);

  const refreshDevices = useCallback(async () => {
    try {
      setErrorBanner(null);
      const list = await hardwareBridge.listDevices();
      setDevices(list);
      setSelectedId((prev) => {
        if (prev && list.some((d) => d.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
      await syncLogs();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to enumerate hardware');
    }
  }, [syncLogs]);

  const loadProfiles = useCallback(async () => {
    try {
      setProfiles(await hardwareBridge.listProfiles());
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    void (async () => {
      setDemoMode(await hardwareBridge.getDemoMode());
      setDaemonMode(await hardwareBridge.getDaemonMode());
      await refreshDevices();
      await loadProfiles();
      setInitialized(true);
    })();
  }, [refreshDevices, loadProfiles]);

  useEffect(() => {
    if (!selectedId) {
      setDeviceState(null);
      return;
    }
    let active = true;
    void (async () => {
      try {
        setErrorBanner(null);
        const state = await hardwareBridge.getDeviceState(selectedId);
        if (active) setDeviceState(state);
        await syncLogs();
      } catch (err) {
        if (active) {
          setErrorBanner(err instanceof Error ? err.message : 'Failed to read device state');
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedId, syncLogs]);

  const selectedDevice = devices.find((d) => d.id === selectedId) ?? null;

  const handleCommand = async (cmd: DeviceCommand) => {
    if (!selectedId) return;
    try {
      setErrorBanner(null);
      const updated = await hardwareBridge.applyCommand(selectedId, cmd);
      setDeviceState(updated);
      setJustCommitted(false);
      await syncLogs();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Hardware command failed');
    }
  };

  const handleCommitOnboard = async () => {
    if (!selectedId) return;
    try {
      setErrorBanner(null);
      await hardwareBridge.commitOnboard(selectedId);
      const refreshed = await hardwareBridge.getDeviceState(selectedId);
      setDeviceState(refreshed);
      setJustCommitted(true);
      window.setTimeout(() => setJustCommitted(false), 2400);
      await syncLogs();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to commit to onboard memory');
    }
  };

  const handleToggleDemo = async () => {
    const next = !demoMode;
    await hardwareBridge.setDemoMode(next);
    setDemoMode(next);
    await refreshDevices();
  };

  const handleToggleDaemon = async () => {
    const next = !daemonMode;
    await hardwareBridge.setDaemonMode(next);
    setDaemonMode(next);
    await syncLogs();
  };

  const handleApplyProfile = async (profile: Profile) => {
    setSelectedId(profile.deviceId);
    const s = profile.settings;
    if (s.pollingRateHz) {
      await hardwareBridge.applyCommand(profile.deviceId, {
        type: 'setPollingRate',
        hz: s.pollingRateHz,
      });
    }
    if (s.dpiStages && s.activeDpiStage != null) {
      await hardwareBridge.applyCommand(profile.deviceId, {
        type: 'setDpiStages',
        stages: s.dpiStages,
        activeIndex: s.activeDpiStage,
      });
    }
    if (s.audioInput) {
      await hardwareBridge.applyCommand(profile.deviceId, {
        type: 'setAudioInput',
        gainScalar: s.audioInput.gainScalar,
        muted: s.audioInput.muted,
        monitoringLevel: s.audioInput.monitoringLevel,
        highPassFilter: s.audioInput.highPassFilter,
        clipguard: s.audioInput.clipguard,
        polarPattern: s.audioInput.polarPattern ?? undefined,
        ledRingEnabled: s.audioInput.ledRingEnabled,
      });
    }
    const refreshed = await hardwareBridge.getDeviceState(profile.deviceId);
    setDeviceState(refreshed);
    setProfilesOpen(false);
    await syncLogs();
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#0C0D0F] text-[#E6E8EC]">
      <DeviceRail
        devices={devices}
        selectedId={selectedId}
        onSelect={setSelectedId}
        demoMode={demoMode}
        onToggleDemo={() => void handleToggleDemo()}
        daemonMode={daemonMode}
        onToggleDaemon={() => void handleToggleDaemon()}
        onRefresh={() => void refreshDevices()}
        onOpenProfiles={() => setProfilesOpen(true)}
        onToggleInspector={() => setInspectorOpen((v) => !v)}
        inspectorOpen={inspectorOpen}
        isNativeDesktop={hardwareBridge.isNativeDesktop()}
      />

      {/* Main Workbench Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Instrument Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#252932] bg-[#101215] px-6 py-3.5">
          {selectedDevice ? (
            <div className="flex items-center gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-[16px] font-semibold tracking-tight text-[#E6E8EC]">
                    {selectedDevice.brand} {selectedDevice.model}
                  </h1>
                  <span className="font-telemetry rounded border border-[#2E3440] bg-[#181B21] px-2 py-0.5 text-[11px] text-[#F59E0B]">
                    {selectedDevice.protocol}
                  </span>
                  <span className="font-telemetry text-[11.5px] text-[#6E7685]">
                    {formatVidPid(selectedDevice.vendorId, selectedDevice.productId)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <h1 className="text-[15px] font-semibold text-[#8B919E]">No Peripheral Selected</h1>
          )}

          {/* Onboard Commit Action */}
          {selectedDevice?.capabilities.onboardMemory?.supported && deviceState && (
            <div className="flex items-center gap-3">
              {justCommitted ? (
                <span className="flex items-center gap-1.5 text-[12px] text-[#22C55E]">
                  <CheckCircle2 className="h-4 w-4" />
                  Saved to Onboard Memory
                </span>
              ) : deviceState.onboardDirty ? (
                <span className="text-[11.5px] text-[#F59E0B]">Unsaved onboard changes</span>
              ) : (
                <span className="text-[11.5px] text-[#6E7685]">Onboard memory synced</span>
              )}

              <button
                type="button"
                onClick={() => void handleCommitOnboard()}
                className={`flex items-center gap-2 rounded px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                  deviceState.onboardDirty
                    ? 'bg-[#F59E0B] text-[#0C0D0F] hover:bg-[#FBBF24]'
                    : 'border border-[#2E3440] bg-[#181B21] text-[#C8CDD6] hover:text-white'
                }`}
              >
                <HardDriveDownload className="h-3.5 w-3.5" />
                Save to Onboard
              </button>
            </div>
          )}
        </header>

        {/* Actionable Error Strip */}
        {errorBanner && (
          <div className="flex items-center justify-between border-b border-[#EF4444]/40 bg-[#EF4444]/10 px-6 py-2.5 text-[12px] text-[#FCA5A5]">
            <span className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              {errorBanner}
            </span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="text-[11px] underline hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Active Hardware Stage */}
        <main className="flex-1 overflow-y-auto px-6 py-6">
          {!initialized ? (
            <div className="flex h-full items-center justify-center text-[12.5px] text-[#6E7685]">
              Scanning connected USB HID &amp; audio devices...
            </div>
          ) : !selectedDevice || !deviceState ? (
            <div className="mx-auto mt-16 max-w-md rounded-lg border border-[#252932] bg-[#131518] p-6 text-center">
              <h2 className="text-[15px] font-semibold text-[#E6E8EC]">
                Connect a Keyboard, Mouse, or Microphone
              </h2>
              <p className="mt-2 text-[12.5px] leading-relaxed text-[#8B919E]">
                Plug in a supported QMK/VIA keyboard, Logitech HID++ mouse, or Windows microphone,
                or enable Demo Mode in the bottom-left rail to inspect simulated hardware.
              </p>
              <button
                type="button"
                onClick={() => void handleToggleDemo()}
                className="mt-4 rounded bg-[#F59E0B] px-4 py-2 text-[12px] font-semibold text-[#0C0D0F] hover:bg-[#FBBF24]"
              >
                Enable Demo Hardware
              </button>
            </div>
          ) : selectedDevice.protocol === 'generic-hid' ? (
            <GenericDeviceFallback descriptor={selectedDevice} />
          ) : selectedDevice.category === 'keyboard' ? (
            <KeyboardWorkbench
              descriptor={selectedDevice}
              state={deviceState}
              onCommand={(cmd) => void handleCommand(cmd)}
            />
          ) : selectedDevice.category === 'mouse' ? (
            <MouseWorkbench
              descriptor={selectedDevice}
              state={deviceState}
              onCommand={(cmd) => void handleCommand(cmd)}
            />
          ) : (
            <MicrophoneWorkbench
              descriptor={selectedDevice}
              state={deviceState}
              onCommand={(cmd) => void handleCommand(cmd)}
            />
          )}
        </main>

        {/* Collapsible Live Protocol Packet Console */}
        <ProtocolInspectorDrawer
          open={inspectorOpen}
          logs={packetLogs}
          onClear={() => {
            void hardwareBridge.clearPacketLogs().then(syncLogs);
          }}
          onClose={() => setInspectorOpen(false)}
        />

        {/* Thin Bench Status Footer */}
        <footer className="flex items-center justify-between border-t border-[#252932] bg-[#0D0F12] px-5 py-1.5 text-[11px] text-[#6E7685]">
          <div className="flex items-center gap-4">
            <span>
              Mode:{' '}
              <strong className="font-medium text-[#A1A8B5]">
                {daemonMode ? 'Tray Daemon Active (Auto-Switch)' : 'Onboard-First (0% Background)'}
              </strong>
            </span>
            <span className="font-telemetry">Devices: {devices.length}</span>
          </div>
          <span className="font-telemetry">OpenHardwareCustom v0.1.0 · GPLv3 / MIT</span>
        </footer>
      </div>

      <ProfileDrawer
        open={profilesOpen}
        onClose={() => setProfilesOpen(false)}
        profiles={profiles}
        selectedDevice={selectedDevice}
        selectedState={deviceState}
        onSaveProfile={async (profile) => {
          await hardwareBridge.saveProfile(profile);
          await loadProfiles();
        }}
        onDeleteProfile={async (id) => {
          await hardwareBridge.deleteProfile(id);
          await loadProfiles();
        }}
        onApplyProfile={handleApplyProfile}
      />
    </div>
  );
}
