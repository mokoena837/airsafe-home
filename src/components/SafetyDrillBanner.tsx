import React from 'react';
import { AlertTriangle, Lock, Volume2 } from 'lucide-react';
import { DrillMode } from '../types/system';

interface SafetyDrillBannerProps {
  drillMode: DrillMode;
  sirenMode: string;
  onClearDrill: () => void;
}

export const SafetyDrillBanner: React.FC<SafetyDrillBannerProps> = ({
  drillMode,
  sirenMode,
  onClearDrill,
}) => {
  if (drillMode === 'normal' || drillMode === 'elevated_co2') return null;

  const isEvac =
    drillMode === 'gas_leak' || drillMode === 'smoke_detected' || drillMode === 'high_co';

  const title =
    drillMode === 'gas_leak'
      ? 'EVACUATE IMMEDIATELY — Suspected Combustible Gas Leak (Kitchen: 14.8% LEL)'
      : drillMode === 'smoke_detected'
        ? 'EVACUATE IMMEDIATELY — Smoke Alarm Interlock Tripped (Living Room)'
        : drillMode === 'high_co'
          ? 'EVACUATE IMMEDIATELY — High Carbon Monoxide Detected (Utility: 84 ppm)'
          : drillMode === 'sensor_fault'
            ? 'Sensor Fault Detected — Kitchen ZE07-CO Checksum Failure'
            : drillMode === 'node_offline'
              ? 'Node Offline (MQTT LWT) — Primary Bedroom Unreachable'
              : 'Mains Power Cut — Hub & Sirens Operating on Battery Backup';

  const message =
    drillMode === 'gas_leak'
      ? 'Leave the building immediately. Do NOT flip light switches or appliances. All fan, damper, and HRV relay outputs are physically FROZEN (zero switching) to avoid ignition.'
      : drillMode === 'smoke_detected'
        ? 'Exit via nearest safe route and call emergency services from outside. All HVAC fans, motorized vents, and relays are HELD FROZEN to avoid spreading smoke.'
        : drillMode === 'high_co'
          ? 'Move all occupants and pets to fresh air immediately and call emergency services. Certified EN 50291 / UL 2034 alarms remain primary.'
          : drillMode === 'sensor_fault'
            ? 'Automatic control ignores the faulty CO channel and maintains safe baseline airflow. Replace/inspect the module and verify logs.'
            : drillMode === 'node_offline'
              ? 'Last-will message received after 90 s timeout. Room damper fails to safe 30% minimum airflow while operator inspects VLAN 30 / power.'
              : 'Utility AC lost. 1000 VA pure sine-wave UPS and 12 V 7 Ah SLA siren battery remain online; phone critical push alert dispatched.';

  return (
    <div
      role="alert"
      className={`rounded-lg border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        isEvac
          ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#7F1D1D]'
          : 'bg-[#FFFBEB] border-[#FCD34D] text-[#78350F]'
      }`}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className={`w-5 h-5 shrink-0 mt-0.5 ${isEvac ? 'text-[#B91C1C]' : 'text-[#B45309]'}`}
        />
        <div className="text-xs leading-relaxed">
          <div className="font-semibold text-sm">{title}</div>
          <p className="mt-0.5">{message}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5" />
              Siren: {sirenMode}
            </span>
            {(drillMode === 'gas_leak' || drillMode === 'smoke_detected') && (
              <span className="inline-flex items-center gap-1 font-semibold text-[#991B1B]">
                <Lock className="w-3.5 h-3.5" />
                Relays: FROZEN (NO SWITCHING)
              </span>
            )}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onClearDrill}
        className={`px-3 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
          isEvac
            ? 'bg-white border-[#FCA5A5] text-[#991B1B] hover:bg-[#FEE2E2]'
            : 'bg-white border-[#FCD34D] text-[#92400E] hover:bg-[#FEF3C7]'
        }`}
      >
        Reset Drill
      </button>
    </div>
  );
};
