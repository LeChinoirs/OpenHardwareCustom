import { useState } from 'react';
import { Check, Code2, Copy, Download, Wrench } from 'lucide-react';
import { hardwareBridge } from '../lib/hardwareBridge';
import { formatVidPid } from '../lib/keycodes';
import type { DeviceDescriptor } from '../types/hardware';

interface GenericDeviceFallbackProps {
  descriptor: DeviceDescriptor;
}

export function GenericDeviceFallback({ descriptor }: GenericDeviceFallbackProps) {
  const [starterJson, setStarterJson] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    const json = await hardwareBridge.generateStarterManifest(descriptor.id);
    setStarterJson(json);
  };

  const handleCopy = async () => {
    if (!starterJson) return;
    await navigator.clipboard.writeText(starterJson);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    if (!starterJson) return;
    const blob = new Blob([starterJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${descriptor.brand.toLowerCase().replace(/\s+/g, '-')}-device.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-[#252932] bg-[#131518] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-[#E6E8EC]">
              <Wrench className="h-4 w-4 text-[#F59E0B]" />
              Unmapped USB HID Device Detected
            </div>
            <p className="max-w-2xl text-[12.5px] leading-relaxed text-[#8B919E]">
              OpenHardwareCustom detected this peripheral over USB HID, but no community device
              manifest matches{' '}
              <span className="font-telemetry text-[#E6E8EC]">
                {formatVidPid(descriptor.vendorId, descriptor.productId)}
              </span>{' '}
              yet. You can generate a schema-compliant starter manifest in one click and submit a
              Pull Request to add support for everyone.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            className="flex items-center gap-2 rounded bg-[#F59E0B] px-4 py-2 text-[12.5px] font-semibold text-[#0C0D0F] hover:bg-[#FBBF24]"
          >
            <Code2 className="h-4 w-4" />
            Generate Starter Manifest
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded border border-[#252932] bg-[#0D0F12] p-3">
            <div className="text-[11px] text-[#6E7685]">USB VID : PID</div>
            <div className="font-telemetry mt-1 text-[13px] text-[#E6E8EC]">
              {formatVidPid(descriptor.vendorId, descriptor.productId)}
            </div>
          </div>
          <div className="rounded border border-[#252932] bg-[#0D0F12] p-3">
            <div className="text-[11px] text-[#6E7685]">Detected Category</div>
            <div className="mt-1 text-[13px] capitalize text-[#E6E8EC]">{descriptor.category}</div>
          </div>
          <div className="rounded border border-[#252932] bg-[#0D0F12] p-3">
            <div className="text-[11px] text-[#6E7685]">Protocol Binding</div>
            <div className="font-telemetry mt-1 text-[13px] text-[#F59E0B]">
              {descriptor.protocol}
            </div>
          </div>
        </div>
      </div>

      {starterJson && (
        <div className="rounded-lg border border-[#252932] bg-[#0E1014] p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-telemetry text-[12px] text-[#A1A8B5]">
              devices/{descriptor.brand.toLowerCase().replace(/[^a-z0-9]+/g, '-')}/model.json
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1.5 rounded border border-[#2C313C] bg-[#181B21] px-3 py-1 text-[11.5px] text-[#D2D6DF] hover:text-white"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#22C55E]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy JSON'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="flex items-center gap-1.5 rounded border border-[#2C313C] bg-[#181B21] px-3 py-1 text-[11.5px] text-[#D2D6DF] hover:text-white"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
            </div>
          </div>
          <pre className="font-telemetry max-h-[320px] overflow-auto rounded border border-[#1E222B] bg-[#090A0C] p-3.5 text-[11.5px] leading-relaxed text-[#C8CDD6]">
            {starterJson}
          </pre>
        </div>
      )}
    </div>
  );
}
