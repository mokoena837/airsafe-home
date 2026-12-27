import React, { useState } from 'react';
import { Bell, Check, Copy, Lock, Smartphone, Volume2 } from 'lucide-react';
import { ALERT_RULES } from '../data/systemData';
import { FIRMWARE_FILES } from '../data/firmwareFiles';

export const AlertsDashboardView: React.FC = () => {
  const [copied, setCopied] = useState(false);
  const lovelace =
    FIRMWARE_FILES.find((f) => f.id === 'lovelace-yaml')?.content || '';

  const handleCopyLovelace = async () => {
    try {
      await navigator.clipboard.writeText(lovelace);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="space-y-6">
      {/* Header summary */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg p-5">
        <h2 className="text-base font-semibold text-[#0F172A]">
          Deliverable 5 · Dashboard Layout, Local Sirens &amp; Alert Routing Setup
        </h2>
        <p className="text-xs text-[#64748B] mt-0.5">
          All critical alerts operate locally over LAN and battery-backed sirens with zero internet requirement. Optional cellular LTE HAT adds off-site SMS backup when occupants are away.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-5 pt-4 border-t border-[#E2E8F0]">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
              <Volume2 className="w-4 h-4 text-[#B91C1C]" />
              Local Siren Cadence Standard
            </div>
            <p className="text-xs text-[#475569] mt-1.5 leading-relaxed">
              <strong>Temporal-3 (Gas / Smoke):</strong> 3 × 0.5 s pulses + 1.5 s pause.{' '}
              <strong>Temporal-4 (CO):</strong> 4 × 0.1 s rapid bursts + 5 s pause. Driven by 12 V 7 Ah SLA backup rail.
            </p>
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
              <Smartphone className="w-4 h-4 text-[#0F766E]" />
              Offline-First Phone Alerts
            </div>
            <p className="text-xs text-[#475569] mt-1.5 leading-relaxed">
              Home Assistant Companion App + self-hosted local <strong>ntfy</strong> server deliver instant push alerts across home Wi-Fi even if ISP fiber is cut. Critical priority bypasses Do-Not-Disturb.
            </p>
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
              <Lock className="w-4 h-4 text-[#0F766E]" />
              Gas &amp; Smoke Action Lockout
            </div>
            <p className="text-xs text-[#475569] mt-1.5 leading-relaxed">
              Alerts explicitly instruct occupants to evacuate and avoid light switches/appliances. No fan, vent, damper, or relay switching commands are ever fired during gas/smoke alarms.
            </p>
          </div>
        </div>
      </section>

      {/* Alert Routing Matrix Table */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#0F766E]" />
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Event Escalation &amp; Relay Interlock Matrix
          </h3>
        </div>
        <div className="overflow-x-auto clean-scroll">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                <th className="py-2.5 px-4 font-semibold">Condition</th>
                <th className="py-2.5 px-3 font-semibold">Severity</th>
                <th className="py-2.5 px-3 font-semibold">Siren Pattern</th>
                <th className="py-2.5 px-3 font-semibold">Relay / HVAC Action</th>
                <th className="py-2.5 px-3 font-semibold">Phone Delivery &amp; Escalation</th>
                <th className="py-2.5 px-4 font-semibold text-center">DND Bypass</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {ALERT_RULES.map((rule) => (
                <tr key={rule.id} className="hover:bg-[#F8FAFC] align-top">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#0F172A]">{rule.condition}</div>
                    <div className="font-mono text-[11px] text-[#64748B] mt-0.5">
                      {rule.triggerThreshold}
                    </div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap font-medium">
                    {rule.severity === 'Critical Evacuation' ? (
                      <span className="text-[#B91C1C]">✖ Critical</span>
                    ) : rule.severity === 'High Fault' ? (
                      <span className="text-[#B45309]">▲ High Fault</span>
                    ) : (
                      <span className="text-[#0F766E]">● Advisory</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-[#334155]">{rule.sirenPattern}</td>
                  <td
                    className={`py-3 px-3 ${
                      rule.severity === 'Critical Evacuation'
                        ? 'text-[#991B1B] font-medium'
                        : 'text-[#334155]'
                    }`}
                  >
                    {rule.relayAction}
                  </td>
                  <td className="py-3 px-3 text-[#475569]">
                    <div>{rule.notificationChannels}</div>
                    <div className="text-[11px] text-[#64748B] mt-0.5">{rule.escalation}</div>
                  </td>
                  <td className="py-3 px-4 text-center font-mono text-[11px]">
                    {rule.quietHoursBypass ? (
                      <span className="text-[#B91C1C] font-semibold">YES</span>
                    ) : (
                      <span className="text-[#64748B]">No</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Lovelace Dashboard Snippet */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Home Assistant Lovelace Dashboard Setup
            </h3>
            <p className="text-[11px] text-[#64748B]">
              Paste into Dashboard → Edit → Raw Configuration Editor for native history charts, setpoint sliders, and safety interlock tiles.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyLovelace}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied YAML' : 'Copy YAML'}
          </button>
        </div>
        <pre className="bg-[#0F172A] text-[#E2E8F0] p-4 overflow-x-auto text-[12px] font-mono leading-relaxed max-h-[360px] clean-scroll">
          {lovelace}
        </pre>
      </section>
    </div>
  );
};
