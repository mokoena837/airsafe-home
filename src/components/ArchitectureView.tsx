import React, { useState } from 'react';
import { Lock, ShieldCheck, Zap } from 'lucide-react';
import { ARCHITECTURE_NODES } from '../data/systemData';
import { ArchNodeSpec } from '../types/system';

interface ArchitectureViewProps {
  relayFrozen: boolean;
}

export const ArchitectureView: React.FC<ArchitectureViewProps> = ({ relayFrozen }) => {
  const [selectedId, setSelectedId] = useState<string>('interlock-ctrl');
  const selected: ArchNodeSpec =
    ARCHITECTURE_NODES.find((n) => n.id === selectedId) || ARCHITECTURE_NODES[0];

  const boxClass = (id: string) =>
    selectedId === id
      ? 'stroke-[#0F766E] stroke-[2.2] fill-[#F0FDFA]'
      : 'stroke-[#CBD5E1] stroke-[1.2] fill-white hover:stroke-[#0F766E]';

  const lifeSafetyClass = (id: string) =>
    selectedId === id
      ? 'stroke-[#B91C1C] stroke-[2.4] fill-[#FEF2F2]'
      : 'stroke-[#DC2626] stroke-[1.5] fill-[#FEF2F2]/60 hover:stroke-[#991B1B]';

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Deliverable 1 · Interactive System Architecture Diagram
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Click any hardware block or network zone below to inspect protocols, security controls, power domain, and fail-safe behavior.
            </p>
          </div>
          <span className="text-xs font-mono text-[#64748B]">
            Offline-First · Air-Gapped Life Safety Layer
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Interactive SVG Architecture Blueprint */}
          <div className="xl:col-span-8 border border-[#E2E8F0] rounded-md bg-[#F8FAFC] p-3 overflow-x-auto clean-scroll">
            <svg viewBox="0 0 880 470" className="w-full min-w-[700px] h-auto block">
              <defs>
                <marker id="arrowSlate" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
                </marker>
                <marker id="arrowTeal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#0F766E" />
                </marker>
                <marker id="arrowRed" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#B91C1C" />
                </marker>
              </defs>

              {/* Zone background frames */}
              <rect x="16" y="16" width="235" height="438" rx="6" fill="none" stroke="#CBD5E1" strokeDasharray="4 4" />
              <text x="28" y="34" fontSize="10" className="fill-[#64748B] font-mono">ROOMS &amp; FIELD SENSING</text>

              <rect x="275" y="16" width="320" height="438" rx="6" fill="none" stroke="#CBD5E1" strokeDasharray="4 4" />
              <text x="287" y="34" fontSize="10" className="fill-[#64748B] font-mono">LOCAL HUB · NO INTERNET REQUIRED</text>

              <rect x="619" y="16" width="245" height="438" rx="6" fill="none" stroke="#CBD5E1" strokeDasharray="4 4" />
              <text x="631" y="34" fontSize="10" className="fill-[#64748B] font-mono">ACTUATION &amp; ALARMS</text>

              {/* Signal lines */}
              {/* Certified Alarms -> Hardwired NC Interlock Loop (Red direct) */}
              <path
                d="M 235 96 L 262 96 L 262 396 L 635 396 L 635 162"
                fill="none"
                stroke="#B91C1C"
                strokeWidth="2.2"
                markerEnd="url(#arrowRed)"
              />
              <rect x="330" y="385" width="208" height="19" rx="3" fill="#FEF2F2" stroke="#FECACA" />
              <text x="434" y="398" textAnchor="middle" fontSize="9.5" className="fill-[#991B1B] font-mono font-medium">
                HARDWIRED NC SAFETY-FREEZE LOOP
              </text>

              {/* Room Nodes -> IoT VLAN */}
              <line x1="235" y1="228" x2="292" y2="228" stroke="#0F766E" strokeWidth="1.8" markerEnd="url(#arrowTeal)" />
              <text x="263" y="218" textAnchor="middle" fontSize="8.5" className="fill-[#0F766E] font-mono">WPA3</text>

              {/* IoT VLAN -> Home Assistant Hub */}
              <line x1="435" y1="192" x2="435" y2="152" stroke="#0F766E" strokeWidth="1.8" markerEnd="url(#arrowTeal)" />
              <text x="444" y="176" fontSize="8.5" className="fill-[#0F766E] font-mono">TLS 1.3 :8883</text>

              {/* Hub -> Actuator Controller */}
              <line x1="575" y1="108" x2="635" y2="108" stroke={relayFrozen ? '#B91C1C' : '#0F766E'} strokeWidth="1.8" strokeDasharray={relayFrozen ? '4 4' : 'none'} markerEnd={relayFrozen ? 'url(#arrowRed)' : 'url(#arrowTeal)'} />
              <text x="605" y="99" textAnchor="middle" fontSize="8.5" className={`font-mono ${relayFrozen ? 'fill-[#B91C1C]' : 'fill-[#475569]'}`}>
                {relayFrozen ? 'FROZEN' : 'mTLS CMD'}
              </text>

              {/* Actuator -> HRV / Dampers / Fans */}
              <line x1="742" y1="162" x2="742" y2="210" stroke={relayFrozen ? '#B91C1C' : '#475569'} strokeWidth="1.8" strokeDasharray={relayFrozen ? '3 3' : 'none'} markerEnd="url(#arrowSlate)" />
              <text x="750" y="191" fontSize="8.5" className="fill-[#475569] font-mono">0–10V / 24V</text>

              {/* Hub -> Sirens & Alerts */}
              <path d="M 575 135 L 605 135 L 605 335 L 635 335" fill="none" stroke="#B91C1C" strokeWidth="1.5" markerEnd="url(#arrowRed)" />

              {/* UPS -> Hub & VLAN */}
              <line x1="435" y1="305" x2="435" y2="266" stroke="#475569" strokeWidth="1.6" markerEnd="url(#arrowSlate)" />
              <text x="444" y="290" fontSize="8.5" className="fill-[#475569] font-mono">USB HID (NUT)</text>

              {/* Node 1: Certified Alarms */}
              <g onClick={() => setSelectedId('cert-alarms')} className="cursor-pointer">
                <rect x="32" y="56" width="203" height="82" rx="6" className={lifeSafetyClass('cert-alarms')} />
                <text x="46" y="80" fontSize="11.5" fontWeight="600" className="fill-[#991B1B]">
                  Certified Smoke / CO / Gas
                </text>
                <text x="46" y="96" fontSize="9.5" className="fill-[#7F1D1D] font-mono">
                  EN 14604 · EN 50291 · EN 50194
                </text>
                <text x="46" y="114" fontSize="9" className="fill-[#475569]">
                  PRIMARY life-safety (independent)
                </text>
                <text x="46" y="128" fontSize="9" className="fill-[#475569]">
                  10-yr Li battery + mains + NC relay
                </text>
              </g>

              {/* Node 2: ESP32 Room Nodes */}
              <g onClick={() => setSelectedId('room-nodes')} className="cursor-pointer">
                <rect x="32" y="176" width="203" height="106" rx="6" className={boxClass('room-nodes')} />
                <text x="46" y="200" fontSize="11.5" fontWeight="600" className="fill-[#0F172A]">
                  ESP32-S3 Room Nodes (×6)
                </text>
                <text x="46" y="216" fontSize="9.5" className="fill-[#0F766E] font-mono">
                  SCD41 · SEN55 · SHT45
                </text>
                <text x="46" y="232" fontSize="9.5" className="fill-[#0F766E] font-mono">
                  ZE07-CO · TGS2611 + ADS1115
                </text>
                <text x="46" y="250" fontSize="9" className="fill-[#475569]">
                  Secure Boot v2 · Flash Enc. · Signed OTA
                </text>
                <text x="46" y="264" fontSize="9" className="fill-[#475569]">
                  5 V DC + optional LiFePO₄ backup
                </text>
              </g>

              {/* Note box in Rooms lane */}
              <g>
                <rect x="32" y="308" width="203" height="62" rx="6" fill="#F1F5F9" stroke="#E2E8F0" />
                <text x="46" y="328" fontSize="10" fontWeight="600" className="fill-[#334155]">
                  Mounting Discipline
                </text>
                <text x="46" y="344" fontSize="9" className="fill-[#475569]">
                  • CO₂/CO/PM: 1.2–1.5 m breathing height
                </text>
                <text x="46" y="358" fontSize="9" className="fill-[#475569]">
                  • CH₄ high (ceiling) · LPG low (floor)
                </text>
              </g>

              {/* Node 3: Home Assistant Hub */}
              <g onClick={() => setSelectedId('ha-hub')} className="cursor-pointer">
                <rect x="292" y="56" width="283" height="96" rx="6" className={boxClass('ha-hub')} />
                <text x="308" y="81" fontSize="12" fontWeight="600" className="fill-[#0F172A]">
                  Home Assistant OS + Mosquitto MQTT
                </text>
                <text x="308" y="98" fontSize="9.5" className="fill-[#0F766E] font-mono">
                  Intel N100 · Local DB (365 d) · 10.30.0.10
                </text>
                <text x="308" y="116" fontSize="9" className="fill-[#475569]">
                  • Mutual TLS 1.3 + Per-Node Topic ACLs
                </text>
                <text x="308" y="131" fontSize="9" className="fill-[#475569]">
                  • Hysteresis logic · Fault / Offline / LWT watch
                </text>
              </g>

              {/* Node 4: Isolated IoT VLAN */}
              <g onClick={() => setSelectedId('iot-vlan')} className="cursor-pointer">
                <rect x="292" y="192" width="283" height="74" rx="6" className={boxClass('iot-vlan')} />
                <text x="308" y="216" fontSize="11.5" fontWeight="600" className="fill-[#0F172A]">
                  Isolated IoT VLAN 30 + PoE+ Switch
                </text>
                <text x="308" y="233" fontSize="9.5" className="fill-[#475569] font-mono">
                  No WAN Egress · Internal NTP · WPA3-PSK
                </text>
                <text x="308" y="250" fontSize="9" className="fill-[#475569]">
                  Firewall permits ONLY TCP 8883 → Broker
                </text>
              </g>

              {/* Node 5: UPS Battery Backup */}
              <g onClick={() => setSelectedId('ups-power')} className="cursor-pointer">
                <rect x="292" y="305" width="283" height="66" rx="6" className={boxClass('ups-power')} />
                <text x="308" y="328" fontSize="11.5" fontWeight="600" className="fill-[#0F172A]">
                  Pure Sine-Wave UPS (1000 VA)
                </text>
                <text x="308" y="344" fontSize="9.5" className="fill-[#475569] font-mono">
                  ≥ 90 min Hub + AP + Switch · NUT Monitoring
                </text>
                <text x="308" y="358" fontSize="9" className="fill-[#475569]">
                  Triggers instant mains-cut phone alert
                </text>
              </g>

              {/* Node 6: Actuator & Interlock Controller */}
              <g onClick={() => setSelectedId('interlock-ctrl')} className="cursor-pointer">
                <rect x="635" y="56" width="214" height="106" rx="6" className={relayFrozen ? lifeSafetyClass('interlock-ctrl') : boxClass('interlock-ctrl')} />
                <text x="649" y="80" fontSize="11.5" fontWeight="600" className="fill-[#0F172A]">
                  Actuator &amp; Freeze Board
                </text>
                <text x="649" y="96" fontSize="9.5" className="fill-[#0F766E] font-mono">
                  Opto Relays · Dual 0–10 V DAC
                </text>
                <text x="649" y="114" fontSize="9" className="fill-[#475569]">
                  24 V coil bus routed through NC
                </text>
                <text x="649" y="128" fontSize="9" className="fill-[#475569]">
                  safety loop (physical cut-out)
                </text>
                <text x="649" y="146" fontSize="9" fontWeight="600" className={relayFrozen ? 'fill-[#B91C1C]' : 'fill-[#15803D]'}>
                  {relayFrozen ? 'STATUS: LOCKED / NO SWITCH' : 'STATUS: ARMED · 60 s WDT'}
                </text>
              </g>

              {/* Node 7: HRV / Dampers / Fans */}
              <g onClick={() => setSelectedId('hvac-loads')} className="cursor-pointer">
                <rect x="635" y="210" width="214" height="84" rx="6" className={boxClass('hvac-loads')} />
                <text x="649" y="233" fontSize="11.5" fontWeight="600" className="fill-[#0F172A]">
                  HRV, Dampers &amp; Exhaust Fans
                </text>
                <text x="649" y="249" fontSize="9.5" className="fill-[#475569] font-mono">
                  EC Motor · 24 V Zone Blades
                </text>
                <text x="649" y="266" fontSize="9" className="fill-[#475569]">
                  Pro mains &amp; duct install required
                </text>
                <text x="649" y="280" fontSize="9" className="fill-[#475569]">
                  No oxygen / chemical injection
                </text>
              </g>

              {/* Node 8: Sirens & Phone Alert Gateway */}
              <g onClick={() => setSelectedId('sirens-alerts')} className="cursor-pointer">
                <rect x="635" y="314" width="214" height="82" rx="6" className={lifeSafetyClass('sirens-alerts')} />
                <text x="649" y="337" fontSize="11.5" fontWeight="600" className="fill-[#991B1B]">
                  Sirens &amp; Phone Push Alerts
                </text>
                <text x="649" y="353" fontSize="9.5" className="fill-[#7F1D1D] font-mono">
                  105 dB Piezo + 12 V 7 Ah SLA
                </text>
                <text x="649" y="370" fontSize="9" className="fill-[#475569]">
                  Local ntfy / HA Critical Push
                </text>
                <text x="649" y="384" fontSize="9" className="fill-[#475569]">
                  Temporal-3 (Gas/Smoke) · T-4 (CO)
                </text>
              </g>
            </svg>
          </div>

          {/* Right Inspector Pane */}
          <div className="xl:col-span-4 border border-[#E2E8F0] rounded-md p-5 bg-white space-y-4">
            <div>
              <div className="text-xs font-mono text-[#0F766E]">{selected.domain}</div>
              <h3 className="text-base font-semibold text-[#0F172A] mt-0.5">{selected.label}</h3>
              <p className="text-xs font-mono text-[#64748B] mt-0.5">{selected.subtitle}</p>
            </div>

            <p className="text-sm text-[#334155] leading-relaxed">{selected.details}</p>

            <div className="space-y-3 pt-3 border-t border-[#E2E8F0] text-xs">
              <div>
                <div className="font-semibold text-[#0F172A]">Protocol &amp; Interface</div>
                <div className="text-[#475569] font-mono mt-0.5">{selected.protocol}</div>
              </div>
              <div>
                <div className="font-semibold text-[#0F172A] inline-flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-[#0F766E]" />
                  Power Domain
                </div>
                <div className="text-[#475569] mt-0.5">{selected.powerSource}</div>
              </div>
              <div>
                <div className="font-semibold text-[#0F172A] inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#0F766E]" />
                  Security Hardening
                </div>
                <div className="text-[#475569] mt-0.5">{selected.security}</div>
              </div>
              <div>
                <div className="font-semibold text-[#0F172A] inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#B91C1C]" />
                  Fail-Safe Behavior
                </div>
                <div className="text-[#475569] mt-0.5">{selected.failSafe}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Physical Ducting & Safety Boundaries */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <img
            src="/src/assets/images/hrv_home_ventilation_cutaway_1798406003510.jpg"
            alt="Whole-home HRV supply and exhaust duct routing"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover min-h-[240px]"
          />
        </div>
        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#0F172A]">
              Non-Negotiable Safety Architecture Principles
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[#334155]">
              <li>
                <strong className="text-[#0F172A]">Independent primary alarms:</strong> Certified UL/EN
                smoke, CO, and gas alarms never rely on Wi-Fi, ESP32 nodes, or Home Assistant.
              </li>
              <li>
                <strong className="text-[#0F172A]">Zero relay switching on gas or smoke:</strong>{' '}
                Inductive fan/damper relays can arc and ignite combustible gas, or spread smoke.
                Both firmware and the hardwired NC loop hold relays frozen.
              </li>
              <li>
                <strong className="text-[#0F172A]">Fresh air only:</strong> System moves outdoor
                air through filtered ducts. Never injects oxygen, ozone, or neutralizing chemicals.
              </li>
              <li>
                <strong className="text-[#0F172A]">Qualified trade installation:</strong> Mains
                wiring, hardwired alarm interconnects, and HRV ductwork must be completed and
                certified by licensed electricians and HVAC professionals.
              </li>
            </ul>
          </div>
          <div className="pt-3 border-t border-[#E2E8F0] text-xs font-mono text-[#64748B]">
            Security Baseline: WPA3 · VLAN 30 · mTLS 1.3 · Secure Boot v2 · ECDSA Signed OTA
          </div>
        </div>
      </div>
    </div>
  );
};
