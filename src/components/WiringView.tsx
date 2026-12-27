import React, { useState } from 'react';
import { ACTUATOR_PINS, HUB_POWER_PINS, ROOM_NODE_PINS } from '../data/systemData';
import { PinRow } from '../types/system';

type WiringSheet = 'node' | 'actuator' | 'hub';

export const WiringView: React.FC = () => {
  const [sheet, setSheet] = useState<WiringSheet>('node');

  const pins: PinRow[] =
    sheet === 'node' ? ROOM_NODE_PINS : sheet === 'actuator' ? ACTUATOR_PINS : HUB_POWER_PINS;

  const sheetTitle =
    sheet === 'node'
      ? 'ESP32-S3 Room Sensor Node Schematic'
      : sheet === 'actuator'
        ? 'Actuator Controller & Hardwired Safety-Freeze Loop'
        : 'Local Hub, UPS & 12 V Siren Power Distribution';

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#E2E8F0] rounded-lg p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Deliverable 3 · Wiring Diagrams &amp; GPIO Pin Tables
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Low-voltage schematics below are safe for bench prototyping. Mains AC wiring and alarm interconnects MUST be executed by a licensed electrician.
            </p>
          </div>
          <div className="flex bg-[#F1F5F9] p-1 rounded-md shrink-0">
            <button
              type="button"
              onClick={() => setSheet('node')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sheet === 'node' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
              }`}
            >
              Room Node
            </button>
            <button
              type="button"
              onClick={() => setSheet('actuator')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sheet === 'actuator' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
              }`}
            >
              Actuator &amp; Interlock
            </button>
            <button
              type="button"
              onClick={() => setSheet('hub')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sheet === 'hub' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
              }`}
            >
              Hub &amp; Power
            </button>
          </div>
        </div>

        {/* SVG Schematic Sheet */}
        <div className="border border-[#E2E8F0] rounded-md bg-[#F8FAFC] p-4 overflow-x-auto clean-scroll">
          <div className="text-xs font-mono text-[#475569] mb-2">{sheetTitle}</div>

          {sheet === 'node' && (
            <svg viewBox="0 0 860 360" className="w-full min-w-[680px] h-auto block">
              {/* Power supply left */}
              <rect x="20" y="24" width="160" height="90" rx="5" fill="#FFFFFF" stroke="#475569" strokeWidth="1.4" />
              <text x="34" y="46" fontSize="11" fontWeight="600" className="fill-[#0F172A]">5 V DC Input + Mini-UPS</text>
              <text x="34" y="64" fontSize="9.5" className="fill-[#475569] font-mono">1 A Polyfuse · 470 µF</text>
              <text x="34" y="80" fontSize="9.5" className="fill-[#0F766E] font-mono">5 V → SEN55 / Gas Heater</text>
              <text x="34" y="96" fontSize="9.5" className="fill-[#2563EB] font-mono">3.3 V LDO → Logic Bus</text>

              {/* ESP32-S3 Center */}
              <rect x="295" y="44" width="210" height="270" rx="6" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2" />
              <text x="400" y="68" textAnchor="middle" fontSize="12" fontWeight="700" className="fill-[#0F172A]">
                ESP32-S3-WROOM-1
              </text>
              <text x="400" y="84" textAnchor="middle" fontSize="9" className="fill-[#64748B] font-mono">
                Secure Boot v2 · N16R8
              </text>

              {/* Left pins */}
              <g className="font-mono" fontSize="9.5" fill="#334155">
                <text x="307" y="116">GPIO10 PWR_SENSE</text>
                <text x="307" y="144">GPIO5  ADC_BATT</text>
                <text x="307" y="180">GPIO11 BUZZER_PWM</text>
                <text x="307" y="208">GPIO12 FAULT_LED</text>
                <text x="307" y="236">GPIO13 MUTE_BTN</text>
                <text x="307" y="280">3V3 / 5V / GND</text>
              </g>

              {/* Right pins */}
              <g className="font-mono" fontSize="9.5" fill="#334155" textAnchor="end">
                <text x="493" y="116">I2C_SDA  GPIO8</text>
                <text x="493" y="144">I2C_SCL  GPIO9</text>
                <text x="493" y="200">UART1_TX GPIO17</text>
                <text x="493" y="228">UART1_RX GPIO18</text>
                <text x="493" y="256">ADC_CO   GPIO4</text>
              </g>

              {/* Left peripherals */}
              <rect x="20" y="142" width="160" height="58" rx="5" fill="#FFFFFF" stroke="#CBD5E1" />
              <text x="34" y="164" fontSize="10.5" fontWeight="600" className="fill-[#0F172A]">Local Piezo &amp; LED</text>
              <text x="34" y="182" fontSize="9" className="fill-[#475569] font-mono">2N7002 MOSFET · 470 Ω</text>

              <rect x="20" y="220" width="160" height="58" rx="5" fill="#FFFFFF" stroke="#CBD5E1" />
              <text x="34" y="242" fontSize="10.5" fontWeight="600" className="fill-[#0F172A]">Test / Mute Button</text>
              <text x="34" y="260" fontSize="9" className="fill-[#475569] font-mono">Active LOW · 10 kΩ PU</text>

              {/* Right I2C Bus Sensors */}
              <line x1="505" y1="112" x2="625" y2="112" stroke="#0F766E" strokeWidth="1.8" />
              <line x1="505" y1="140" x2="625" y2="140" stroke="#2563EB" strokeWidth="1.8" />
              <text x="560" y="104" fontSize="8.5" textAnchor="middle" className="fill-[#0F766E] font-mono">4.7 kΩ PU</text>

              <rect x="625" y="28" width="215" height="44" rx="4" fill="#FFFFFF" stroke="#0F766E" />
              <text x="639" y="47" fontSize="10.5" fontWeight="600" className="fill-[#0F172A]">SCD41 CO₂ (0x62)</text>
              <text x="639" y="62" fontSize="9" className="fill-[#64748B] font-mono">3.3 V · I²C Photoacoustic</text>

              <rect x="625" y="82" width="215" height="44" rx="4" fill="#FFFFFF" stroke="#0F766E" />
              <text x="639" y="101" fontSize="10.5" fontWeight="600" className="fill-[#0F172A]">SEN55 PM / VOC / NOx (0x69)</text>
              <text x="639" y="116" fontSize="9" className="fill-[#64748B] font-mono">5 V Power · 3.3 V I²C Logic</text>

              <rect x="625" y="136" width="215" height="44" rx="4" fill="#FFFFFF" stroke="#0F766E" />
              <text x="639" y="155" fontSize="10.5" fontWeight="600" className="fill-[#0F172A]">SHT45 Ref T/RH (0x44)</text>
              <text x="639" y="170" fontSize="9" className="fill-[#64748B] font-mono">Thermally isolated pocket</text>

              <rect x="625" y="190" width="215" height="54" rx="4" fill="#FFFFFF" stroke="#B91C1C" />
              <text x="639" y="210" fontSize="10.5" fontWeight="600" className="fill-[#991B1B]">ADS1115 (0x48) + TGS2611</text>
              <text x="639" y="226" fontSize="9" className="fill-[#475569] font-mono">CH₄ / LPG Combustible Gas</text>
              <text x="639" y="238" fontSize="8.5" className="fill-[#64748B] font-mono">A0: Load divider · 5 V Heater</text>

              {/* ZE07-CO */}
              <rect x="625" y="264" width="215" height="62" rx="4" fill="#FFFFFF" stroke="#B45309" />
              <text x="639" y="284" fontSize="10.5" fontWeight="600" className="fill-[#92400E]">ZE07-CO Electrochemical</text>
              <text x="639" y="300" fontSize="9" className="fill-[#475569] font-mono">UART1 (9600) + DAC 0.4–2.0 V</text>
              <text x="639" y="314" fontSize="8.5" className="fill-[#64748B] font-mono">Dual-path cross-check vs fault</text>

              {/* Connections */}
              <line x1="625" y1="50" x2="600" y2="50" stroke="#0F766E" strokeWidth="1.2" />
              <line x1="600" y1="50" x2="600" y2="215" stroke="#0F766E" strokeWidth="1.2" />
              <line x1="600" y1="215" x2="625" y2="215" stroke="#0F766E" strokeWidth="1.2" />

              <line x1="505" y1="196" x2="565" y2="196" stroke="#B45309" strokeWidth="1.4" />
              <line x1="565" y1="196" x2="565" y2="288" stroke="#B45309" strokeWidth="1.4" />
              <line x1="565" y1="288" x2="625" y2="288" stroke="#B45309" strokeWidth="1.4" />

              <line x1="505" y1="252" x2="545" y2="252" stroke="#475569" strokeWidth="1.3" />
              <line x1="545" y1="252" x2="545" y2="306" stroke="#475569" strokeWidth="1.3" />
              <line x1="545" y1="306" x2="625" y2="306" stroke="#475569" strokeWidth="1.3" />

              {/* Left wiring */}
              <line x1="180" y1="70" x2="295" y2="112" stroke="#0F766E" strokeWidth="1.4" />
              <line x1="180" y1="90" x2="295" y2="140" stroke="#475569" strokeWidth="1.4" />
              <line x1="180" y1="171" x2="295" y2="190" stroke="#475569" strokeWidth="1.4" />
              <line x1="180" y1="249" x2="295" y2="232" stroke="#475569" strokeWidth="1.4" />
            </svg>
          )}

          {sheet === 'actuator' && (
            <svg viewBox="0 0 860 340" className="w-full min-w-[680px] h-auto block">
              {/* Hardwired NC loop banner */}
              <rect x="24" y="20" width="812" height="58" rx="5" fill="#FEF2F2" stroke="#B91C1C" strokeWidth="1.8" />
              <text x="40" y="42" fontSize="11" fontWeight="700" className="fill-[#991B1B]">
                HARDWIRED SAFETY-FREEZE INTERLOCK LOOP (24 V DC COIL SUPPLY — SERIES NC CONTACTS)
              </text>
              <text x="40" y="61" fontSize="9.5" className="fill-[#7F1D1D] font-mono">
                +24V PSU ──[Certified Gas Alarm NC]──[Certified Smoke Alarm NC]──[Manual E-Stop NC]──► Relay Coil Common Bus
              </text>

              {/* Controller */}
              <rect x="24" y="112" width="235" height="200" rx="6" fill="#FFFFFF" stroke="#0F766E" strokeWidth="1.8" />
              <text x="40" y="136" fontSize="11.5" fontWeight="700" className="fill-[#0F172A]">DIN Actuator ESP32-S3</text>
              <text x="40" y="152" fontSize="9" className="fill-[#0F766E] font-mono">mTLS MQTT · 60 s Heartbeat WDT</text>
              <g className="font-mono" fontSize="9.5" fill="#334155">
                <text x="40" y="182">GPIO4  → Relay 1 (HRV Enable)</text>
                <text x="40" y="204">GPIO5  → Relay 2 (Kitchen Fan)</text>
                <text x="40" y="226">GPIO6  → Relay 3 (Garage Fan)</text>
                <text x="40" y="248">GPIO7  → Relay 4 (12V Siren*)</text>
                <text x="40" y="274">I²C    → GP8403 Dual 0–10 V</text>
                <text x="40" y="294">GPIO17 ← NC Loop Opto Sense</text>
              </g>

              {/* Opto relay board */}
              <rect x="315" y="112" width="230" height="146" rx="6" fill="#FFFFFF" stroke="#475569" strokeWidth="1.5" />
              <text x="331" y="136" fontSize="11.5" fontWeight="600" className="fill-[#0F172A]">Opto-Isolated Relay Bank</text>
              <text x="331" y="154" fontSize="9" className="fill-[#B91C1C] font-mono">Coils powered via NC Loop above</text>
              <text x="331" y="176" fontSize="9.5" className="fill-[#334155] font-mono">CH1–3: Drops immediately on gas/smoke</text>
              <text x="331" y="196" fontSize="9.5" className="fill-[#334155] font-mono">Zero software override possible</text>
              <text x="331" y="220" fontSize="9.5" className="fill-[#64748B] font-mono">Flyback diodes (1N4007) across coils</text>
              <text x="331" y="238" fontSize="9" className="fill-[#64748B] font-mono">DIN RC snubbers on AC fan contactors</text>

              {/* Siren bypass */}
              <rect x="315" y="272" width="230" height="44" rx="5" fill="#FEF2F2" stroke="#DC2626" />
              <text x="331" y="292" fontSize="10" fontWeight="600" className="fill-[#991B1B]">*Siren Relay Bypass (12 V SLA)</text>
              <text x="331" y="306" fontSize="8.5" className="fill-[#7F1D1D] font-mono">Always powered even during NC trip</text>

              {/* Loads */}
              <rect x="604" y="112" width="232" height="146" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
              <text x="620" y="136" fontSize="11.5" fontWeight="600" className="fill-[#0F172A]">HVAC Loads (Pro Install)</text>
              <text x="620" y="160" fontSize="9.5" className="fill-[#334155]">• Central EC HRV (0–10 V speed)</text>
              <text x="620" y="180" fontSize="9.5" className="fill-[#334155]">• 24 V Motorized Zone Dampers</text>
              <text x="620" y="200" fontSize="9.5" className="fill-[#334155]">• Kitchen &amp; Garage EC Fans</text>
              <text x="620" y="226" fontSize="9" className="fill-[#B91C1C] font-mono">
                No relay switching during gas/smoke!
              </text>

              <rect x="604" y="272" width="232" height="44" rx="5" fill="#FFFFFF" stroke="#B91C1C" />
              <text x="620" y="292" fontSize="10.5" fontWeight="600" className="fill-[#991B1B]">105 dB Piezo Sirens + Strobes</text>
              <text x="620" y="306" fontSize="9" className="fill-[#475569] font-mono">Temporal-3 (Gas/Smoke) · T-4 (CO)</text>

              {/* Connections */}
              <line x1="259" y1="186" x2="315" y2="186" stroke="#0F766E" strokeWidth="1.6" />
              <line x1="259" y1="294" x2="315" y2="294" stroke="#B91C1C" strokeWidth="1.6" />
              <line x1="545" y1="186" x2="604" y2="186" stroke="#475569" strokeWidth="1.6" />
              <line x1="545" y1="294" x2="604" y2="294" stroke="#B91C1C" strokeWidth="1.6" />
              <line x1="430" y1="78" x2="430" y2="112" stroke="#B91C1C" strokeWidth="2" />
            </svg>
          )}

          {sheet === 'hub' && (
            <svg viewBox="0 0 860 280" className="w-full min-w-[680px] h-auto block">
              <rect x="24" y="30" width="180" height="210" rx="6" fill="#FFFFFF" stroke="#475569" strokeWidth="1.6" />
              <text x="40" y="56" fontSize="11.5" fontWeight="700" className="fill-[#0F172A]">Utility Mains AC</text>
              <text x="40" y="74" fontSize="9" className="fill-[#64748B] font-mono">Surge Protected · RCBO</text>
              <text x="40" y="102" fontSize="9.5" className="fill-[#334155]">• Feed 1: 1000 VA UPS</text>
              <text x="40" y="122" fontSize="9.5" className="fill-[#334155]">• Feed 2: HDR-60-24 DIN</text>
              <text x="40" y="142" fontSize="9.5" className="fill-[#334155]">• Feed 3: HDR-30-12 DIN</text>
              <text x="40" y="182" fontSize="9" className="fill-[#B45309] font-mono">Licensed Electrician</text>
              <text x="40" y="196" fontSize="9" className="fill-[#B45309] font-mono">Required for AC Side</text>

              <rect x="260" y="30" width="250" height="96" rx="6" fill="#FFFFFF" stroke="#0F766E" strokeWidth="1.8" />
              <text x="276" y="54" fontSize="11.5" fontWeight="700" className="fill-[#0F172A]">1000 VA Pure Sine UPS</text>
              <text x="276" y="72" fontSize="9" className="fill-[#0F766E] font-mono">USB HID → HA NUT Add-on</text>
              <text x="276" y="92" fontSize="9.5" className="fill-[#475569]">Powers Mini-PC + PoE+ Switch + AP</text>
              <text x="276" y="108" fontSize="9.5" className="fill-[#475569]">≥ 90 min runtime · Instant cut alert</text>

              <rect x="260" y="148" width="250" height="92" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
              <text x="276" y="172" fontSize="11.5" fontWeight="600" className="fill-[#0F172A]">DIN 24 V + 12 V DC Rails</text>
              <text x="276" y="190" fontSize="9" className="fill-[#475569] font-mono">Mean Well HDR-60-24 (2 A fused)</text>
              <text x="276" y="208" fontSize="9" className="fill-[#475569] font-mono">Mean Well HDR-30-12 + 7 Ah SLA</text>
              <text x="276" y="226" fontSize="9" className="fill-[#64748B] font-mono">Power-Good opto → Actuator GPIO18</text>

              <rect x="570" y="30" width="265" height="96" rx="6" fill="#FFFFFF" stroke="#0F766E" strokeWidth="1.5" />
              <text x="586" y="54" fontSize="11.5" fontWeight="600" className="fill-[#0F172A]">Mini-PC + VLAN 30 AP</text>
              <text x="586" y="72" fontSize="9" className="fill-[#475569] font-mono">10.30.0.10 (MQTT TLS + NTP)</text>
              <text x="586" y="92" fontSize="9.5" className="fill-[#475569]">Encrypted nightly NVMe backups</text>
              <text x="586" y="108" fontSize="9.5" className="fill-[#475569]">Graceful shutdown at 15% UPS SOC</text>

              <rect x="570" y="148" width="265" height="92" rx="6" fill="#FEF2F2" stroke="#B91C1C" strokeWidth="1.5" />
              <text x="586" y="172" fontSize="11.5" fontWeight="600" className="fill-[#991B1B]">Protected Evacuation Bus</text>
              <text x="586" y="190" fontSize="9" className="fill-[#7F1D1D] font-mono">12 V 7 Ah SLA Float (13.6 V)</text>
              <text x="586" y="210" fontSize="9.5" className="fill-[#475569]">Feeds floor sirens + strobes even</text>
              <text x="586" y="224" fontSize="9.5" className="fill-[#475569]">if Hub, Wi-Fi, and mains are lost</text>

              <line x1="204" y1="78" x2="260" y2="78" stroke="#0F766E" strokeWidth="1.8" />
              <line x1="204" y1="194" x2="260" y2="194" stroke="#475569" strokeWidth="1.8" />
              <line x1="510" y1="78" x2="570" y2="78" stroke="#0F766E" strokeWidth="1.8" />
              <line x1="510" y1="194" x2="570" y2="194" stroke="#B91C1C" strokeWidth="1.8" />
            </svg>
          )}
        </div>
      </section>

      {/* Complete GPIO Pin Table */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0]">
          <h3 className="text-sm font-semibold text-[#0F172A]">Pin Allocation Table · {sheetTitle}</h3>
        </div>
        <div className="overflow-x-auto clean-scroll">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                <th className="py-2.5 px-4 font-semibold">Pin / Rail</th>
                <th className="py-2.5 px-3 font-semibold">Signal</th>
                <th className="py-2.5 px-3 font-semibold">Connected To</th>
                <th className="py-2.5 px-3 font-semibold">Bus</th>
                <th className="py-2.5 px-3 font-semibold">Level</th>
                <th className="py-2.5 px-3 font-semibold">Pull / Config</th>
                <th className="py-2.5 px-4 font-semibold">Engineering Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {pins.map((row) => (
                <tr key={row.gpio + row.signal} className="hover:bg-[#F8FAFC]">
                  <td className="py-2.5 px-4 font-mono font-semibold text-[#0F766E] whitespace-nowrap">
                    {row.gpio}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[#0F172A] whitespace-nowrap">{row.signal}</td>
                  <td className="py-2.5 px-3 text-[#334155]">{row.connectedTo}</td>
                  <td className="py-2.5 px-3 font-mono text-[#475569] whitespace-nowrap">{row.bus}</td>
                  <td className="py-2.5 px-3 font-mono text-[#475569] whitespace-nowrap">{row.voltage}</td>
                  <td className="py-2.5 px-3 text-[#475569] whitespace-nowrap">{row.pullConfig}</td>
                  <td className="py-2.5 px-4 text-[#64748B]">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Physical PCB / Enclosure Cutaway */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="lg:col-span-5 bg-[#F1F5F9]">
          <img
            src="/src/assets/images/esp32_air_node_hardware_1798406004111.jpg"
            alt="ESP32-S3 air quality sensor node cutaway PCB"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover min-h-[220px]"
          />
        </div>
        <div className="lg:col-span-7 p-5 flex flex-col justify-center space-y-2">
          <h3 className="text-base font-semibold text-[#0F172A]">
            Enclosure Thermal &amp; Airflow Layout Guidelines
          </h3>
          <p className="text-sm text-[#475569] leading-relaxed">
            Place the heated TGS2611 combustible gas sensor in the <strong>top exhaust chimney</strong> so its 280 mW heater vents upward and out without warming the board. Mount the SHT45 reference temperature/humidity sensor inside a separate <strong>lower intake baffle</strong> away from the ESP32-S3 module and 3.3 V regulator.
          </p>
          <p className="text-xs font-mono text-[#64748B] pt-1">
            Use star-grounding for the 5 V gas heater return · Keep I²C harness &lt; 15 cm · Seal cable gland for kitchen/garage humidity protection.
          </p>
        </div>
      </section>
    </div>
  );
};
