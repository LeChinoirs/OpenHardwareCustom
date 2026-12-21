import { useState } from 'react';
import { Download, Plus, Trash2, Upload, X } from 'lucide-react';
import type { DeviceDescriptor, DeviceState, Profile } from '../types/hardware';

interface ProfileDrawerProps {
  open: boolean;
  onClose: () => void;
  profiles: Profile[];
  selectedDevice: DeviceDescriptor | null;
  selectedState: DeviceState | null;
  onSaveProfile: (profile: Profile) => Promise<void>;
  onDeleteProfile: (profileId: string) => Promise<void>;
  onApplyProfile: (profile: Profile) => Promise<void>;
}

export function ProfileDrawer({
  open,
  onClose,
  profiles,
  selectedDevice,
  selectedState,
  onSaveProfile,
  onDeleteProfile,
  onApplyProfile,
}: ProfileDrawerProps) {
  const [name, setName] = useState('');
  const [triggers, setTriggers] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  if (!open) return null;

  const handleCreate = async () => {
    if (!selectedDevice || !selectedState || !name.trim()) return;
    const id = `${name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now().toString(36)}`;

    const profile: Profile = {
      schemaVersion: '1.0',
      id,
      name: name.trim(),
      deviceId: selectedDevice.id,
      appTriggers: triggers
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      createdAt: new Date().toISOString(),
      settings: selectedState,
    };

    await onSaveProfile(profile);
    setName('');
    setTriggers('');
  };

  const handleExport = (profile: Profile) => {
    const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${profile.id}.ohc-profile.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (file: File) => {
    try {
      setImportError(null);
      const parsed = JSON.parse(await file.text()) as Profile;
      if (parsed.schemaVersion !== '1.0' || !parsed.id || !parsed.deviceId || !parsed.settings) {
        throw new Error('Invalid OpenHardwareCustom profile JSON');
      }
      await onSaveProfile(parsed);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to parse JSON');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60">
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#252932] bg-[#111317]">
        <div className="flex items-center justify-between border-b border-[#252932] px-5 py-4">
          <div>
            <h2 className="text-[14px] font-semibold text-[#E6E8EC]">
              Profiles & App Auto-Switch
            </h2>
            <p className="text-[11px] text-[#6E7685]">
              Portable JSON snapshots with optional Tray Daemon executable triggers
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[#8B919E] hover:bg-[#1E222B] hover:text-white"
            aria-label="Close profiles drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Save Current Device Snapshot */}
          {selectedDevice && selectedState && (
            <div className="space-y-3 rounded-lg border border-[#252932] bg-[#161920] p-4">
              <div className="text-[12px] font-medium text-[#E6E8EC]">
                Snapshot Current State ({selectedDevice.model})
              </div>
              <input
                type="text"
                placeholder="Profile name (e.g. CS2 Tournament)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded border border-[#2C313C] bg-[#0D0F12] px-3 py-2 text-[12px] text-[#E6E8EC] outline-none focus:border-[#F59E0B]"
              />
              <input
                type="text"
                placeholder="Auto-switch apps (comma-separated, e.g. cs2.exe, obs64.exe)"
                value={triggers}
                onChange={(e) => setTriggers(e.target.value)}
                className="font-telemetry w-full rounded border border-[#2C313C] bg-[#0D0F12] px-3 py-2 text-[11.5px] text-[#E6E8EC] outline-none focus:border-[#F59E0B]"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={!name.trim()}
                  className="flex items-center gap-1.5 rounded bg-[#F59E0B] px-3.5 py-1.5 text-[12px] font-semibold text-[#0C0D0F] hover:bg-[#FBBF24] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Save Profile
                </button>

                <label className="flex cursor-pointer items-center gap-1.5 rounded border border-[#2C313C] bg-[#1B1E25] px-3 py-1.5 text-[11.5px] text-[#C8CDD6] hover:text-white">
                  <Upload className="h-3.5 w-3.5" />
                  Import JSON
                  <input
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleImportFile(f);
                    }}
                  />
                </label>
              </div>
              {importError && <p className="text-[11px] text-[#EF4444]">{importError}</p>}
            </div>
          )}

          {/* Saved Profiles List */}
          <div className="space-y-2.5">
            <div className="text-[12px] font-medium text-[#8B919E]">
              Saved Profiles ({profiles.length})
            </div>
            {profiles.map((p) => (
              <div
                key={p.id}
                className="rounded-lg border border-[#252932] bg-[#14171D] p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[13px] font-medium text-[#E6E8EC]">{p.name}</div>
                    <div className="font-telemetry mt-0.5 text-[10.5px] text-[#6E7685]">
                      Target: {p.deviceId}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleExport(p)}
                      title="Export JSON"
                      className="rounded p-1.5 text-[#8B919E] hover:bg-[#222630] hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteProfile(p.id)}
                      title="Delete profile"
                      className="rounded p-1.5 text-[#8B919E] hover:bg-[#2A1B1E] hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {p.appTriggers.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {p.appTriggers.map((exe) => (
                      <span
                        key={exe}
                        className="font-telemetry rounded bg-[#1E222B] px-2 py-0.5 text-[10px] text-[#F59E0B]"
                      >
                        {exe}
                      </span>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void onApplyProfile(p)}
                  className="mt-3 w-full rounded border border-[#2E3440] bg-[#1B1F27] py-1.5 text-[11.5px] font-medium text-[#E6E8EC] hover:border-[#F59E0B]/60"
                >
                  Apply to Hardware
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
