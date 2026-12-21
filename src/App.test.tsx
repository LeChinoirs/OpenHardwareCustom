import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('OpenHardwareCustom Workbench', () => {
  it('loads demo hardware, configures mouse polling rate, commits onboard, and inspects packets', async () => {
    render(<App />);

    // Keyboard loads first
    await screen.findByText('OpenHardwareCustom Bench-75 Mechanical (Demo)');

    // Switch to Mouse
    fireEvent.click(screen.getByRole('button', { name: /Bench-M1 Wireless/i }));
    await screen.findByText('Sensor DPI Stages');

    // Open Protocol Inspector drawer
    fireEvent.click(screen.getByRole('button', { name: /Protocol Inspector/i }));

    // Change polling rate to 4000 Hz
    fireEvent.click(screen.getByRole('button', { name: '4k' }));
    await waitFor(() => {
      expect(screen.getByText(/0\.250 ms/i)).toBeInTheDocument();
      expect(
        screen.getByText(/HID\+\+ 0x8060\/0x8061 SetReportRate -> 4000 Hz/i)
      ).toBeInTheDocument();
      expect(screen.getByText(/Unsaved onboard changes/i)).toBeInTheDocument();
    });

    // Commit to onboard memory
    fireEvent.click(screen.getByRole('button', { name: /Save to Onboard/i }));
    await screen.findByText(/Saved to Onboard Memory/i);

    // Switch to Microphone and toggle mute
    fireEvent.click(screen.getByRole('button', { name: /Bench-Cast USB Mic/i }));
    await screen.findByText(/Real-Time Input Level/i);
    fireEvent.click(screen.getByRole('button', { name: /^Live$/i }));
    await screen.findByRole('button', { name: /^Muted$/i });

    // Switch to Unmapped USB HID device and generate starter JSON manifest
    fireEvent.click(screen.getByRole('button', { name: /CK550 V2/i }));
    await screen.findByText(/Unmapped USB HID Device Detected/i);
    fireEvent.click(screen.getByRole('button', { name: /Generate Starter Manifest/i }));
    await screen.findByText(/"vendorId": "0x2516"/);
  });
});
