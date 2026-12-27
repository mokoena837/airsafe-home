import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Lock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings2,
  ShieldAlert,
  Volume2,
} from 'lucide-react';
import { METRIC_META } from '../data/systemData';
import { DrillMode, MetricKey, NavSection, RoomState, ThresholdConfig } from '../types/system';

interface OverviewAndLiveViewProps {
  rooms: RoomState[];
  selectedRoomId: string;
  onSelectRoom: (id: string) => void;
  onUpdateThreshold: (roomId: string, key: keyof ThresholdConfig, value: number) => void;
  drillMode: DrillMode;
  onSetDrillMode: (mode: DrillMode) => void;
  isSimRunning: boolean;
  onToggleSim: () => void;
  relayFrozen: boolean;
  sirenMode: string;
  hrvSpeedPct: number;
  hubOnBattery: boolean;
  hubBatteryPct: number;
  onNavigate: (section: NavSection) => void;
  onResetDefaults: () => void;
  onAddRoom: () => void;
  onEditRoom: (room: RoomState) => void;
  onSeedSamples: () => void;
  seeding: boolean;
}

const DRILL_OPTIONS: { id: DrillMode; label: string; critical?: boolean }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'elevated_co2', label: 'Elevated CO₂' },
  { id: 'high_co', label: 'High CO', critical: true },
  { id: 'gas_leak', label: 'Gas Leak', critical: true },
  { id: 'smoke_detected', label: 'Smoke', critical: true },
  { id: 'sensor_fault', label: 'Sensor Fault' },
  { id: 'node_offline', label: 'Node Offline' },
  { id: 'power_cut', label: 'Power Cut' },
];

export const OverviewAndLiveView: React.FC<OverviewAndLiveViewProps> = ({
  rooms,
  selectedRoomId,
  onSelectRoom,
  onUpdateThreshold,
  drillMode,
  onSetDrillMode,
  isSimRunning,
  onToggleSim,
  relayFrozen,
  sirenMode,
  hrvSpeedPct,
  hubOnBattery,
  hubBatteryPct,
  onNavigate,
  onResetDefaults,
  onAddRoom,
  onEditRoom,
  onSeedSamples,
  seeding,
}) => {
  const [activeMetric, setActiveMetric] = useState<MetricKey>('co2');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (rooms.length === 0) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-10 text-center space-y-4">
        <h2 className="text-lg font-semibold text-[#0F172A]">No rooms configured yet</h2>
        <p className="text-sm text-[#64748B] max-w-md mx-auto">
          Add your first room and connect an ESP32-S3 air sensor node (MQTT WebSocket, USB Serial,
          or simulated), or load a 6-room starter layout.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onAddRoom}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-[#0F766E] text-white hover:bg-[#0D5E58] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Room &amp; Connect Sensor
          </button>
          <button
            type="button"
            disabled={seeding}
            onClick={onSeedSamples}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer disabled:opacity-60"
          >
            {seeding ? 'Loading Sample Rooms…' : 'Load 6 Sample Rooms'}
          </button>
        </div>
      </div>
    );
  }

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) || rooms[0];
  const onlineCount = rooms.filter((r) => !r.offline).length;
  const faultCount = rooms.filter((r) => r.sensorFault !== null).length;
  const peakCo2 = Math.max(...rooms.filter((r) => !r.offline).map((r) => r.readings.co2), 0);
  const peakCo = Math.max(...rooms.filter((r) => !r.offline).map((r) => r.readings.co), 0);
  const peakLel = Math.max(...rooms.filter((r) => !r.offline).map((r) => r.readings.lel), 0);

  const meta = METRIC_META[activeMetric];

  const chartData = useMemo(() => {
    const pts = selectedRoom.history;
    const values = pts.map((p) => p[activeMetric]);
    const threshOn =
      activeMetric === 'co2'
        ? selectedRoom.thresholds.co2On
        : activeMetric === 'pm25'
          ? selectedRoom.thresholds.pm25On
          : activeMetric === 'voc'
            ? selectedRoom.thresholds.vocOn
            : activeMetric === 'rh'
              ? selectedRoom.thresholds.rhOn
              : activeMetric === 'co'
                ? selectedRoom.thresholds.coAlarm
                : activeMetric === 'lel'
                  ? selectedRoom.thresholds.lelAlarm
                  : null;
    const threshOff =
      activeMetric === 'co2'
        ? selectedRoom.thresholds.co2On - selectedRoom.thresholds.co2Hyst
        : activeMetric === 'pm25'
          ? selectedRoom.thresholds.pm25On - selectedRoom.thresholds.pm25Hyst
          : activeMetric === 'voc'
            ? selectedRoom.thresholds.vocOn - selectedRoom.thresholds.vocHyst
            : activeMetric === 'rh'
              ? selectedRoom.thresholds.rhOn - selectedRoom.thresholds.rhHyst
              : null;

    const maxVal = Math.max(
      meta.yMax,
      ...values,
      threshOn !== null ? threshOn * 1.12 : 0
    );
    const minVal = Math.min(meta.yMin, ...values);
    return { pts, values, threshOn, threshOff, minVal, maxVal };
  }, [selectedRoom, activeMetric, meta]);

  // SVG chart geometry
  const W = 760;
  const H = 240;
  const padL = 50;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const toX = (i: number) =>
    padL + (chartData.pts.length > 1 ? (i / (chartData.pts.length - 1)) * plotW : 0);
  const toY = (v: number) => {
    const span = Math.max(1, chartData.maxVal - chartData.minVal);
    return padT + plotH - ((v - chartData.minVal) / span) * plotH;
  };

  const linePath = chartData.values
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`)
    .join(' ');
  const areaPath =
    chartData.values.length > 0
      ? `${linePath} L ${toX(chartData.values.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${toX(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(
    (t) => chartData.minVal + (chartData.maxVal - chartData.minVal) * t
  );

  const activeHover =
    hoverIdx !== null && chartData.pts[hoverIdx] ? chartData.pts[hoverIdx] : null;

  return (
    <div className="space-y-6">
      {/* Safety Drill & Simulation Control Bar */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Interactive Safety Drill &amp; Fault Simulation
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Test how the local hub, sirens, and hardwired relay-freeze interlock react to each event.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleSim}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSimRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isSimRunning ? 'Pause Live Feed' : 'Resume Feed'}
            </button>
            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center gap-1.5">
          {DRILL_OPTIONS.map((opt) => {
            const active = drillMode === opt.id;
            const activeClasses = opt.critical
              ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
              : 'bg-[#0F766E] text-white border-[#0F766E]';
            const idleClasses = opt.critical
              ? 'bg-white text-[#991B1B] border-[#FECACA] hover:bg-[#FEF2F2]'
              : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:bg-[#F1F5F9]';
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSetDrillMode(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? activeClasses : idleClasses
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Single-Row Summary Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E8F0] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0]">
        <div className="p-4">
          <div className="text-xs text-[#64748B]">Room Nodes Reporting</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-[#0F172A]">
              {onlineCount}/{rooms.length}
            </span>
            <span className="text-xs font-mono text-[#64748B]">TLS MQTT</span>
          </div>
          <div className="mt-1 text-xs text-[#475569]">
            {faultCount > 0 ? (
              <span className="text-[#B45309] font-medium">▲ {faultCount} sensor fault flagged</span>
            ) : onlineCount < rooms.length ? (
              <span className="text-[#B45309] font-medium">▲ {rooms.length - onlineCount} node offline (LWT)</span>
            ) : (
              <span className="text-[#15803D]">● All channels valid</span>
            )}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#64748B]">Safety-Freeze Interlock</div>
          <div className="mt-1 flex items-center gap-2">
            {relayFrozen ? (
              <>
                <Lock className="w-4 h-4 text-[#B91C1C]" />
                <span className="text-xl font-mono font-semibold text-[#B91C1C]">LOCKED</span>
              </>
            ) : (
              <span className="text-xl font-mono font-semibold text-[#15803D]">ARMED</span>
            )}
          </div>
          <div className="mt-1 text-xs text-[#475569]">
            {relayFrozen
              ? 'Zero switching on fans/vents/relays'
              : 'NC hardware loop closed · Auto active'}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#64748B]">HRV Airflow &amp; Hub Power</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-2xl font-mono font-semibold tabular-nums text-[#0F172A]">
              {relayFrozen || hubOnBattery ? '0' : hrvSpeedPct}
            </span>
            <span className="text-xs font-mono text-[#64748B]">% EC</span>
          </div>
          <div className="mt-1 text-xs text-[#475569]">
            {hubOnBattery ? (
              <span className="text-[#B45309] font-medium">
                ▲ UPS Battery ({hubBatteryPct}%)
              </span>
            ) : (
              <span>Mains OK · UPS {hubBatteryPct}% float</span>
            )}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#64748B]">Peak Gas / CO / CO₂</div>
          <div className="mt-1 flex items-baseline gap-2.5 font-mono tabular-nums">
            <span className={`text-lg font-semibold ${peakLel >= 10 ? 'text-[#B91C1C]' : 'text-[#0F172A]'}`}>
              {peakLel.toFixed(1)}% <span className="text-[11px] font-normal text-[#64748B]">LEL</span>
            </span>
            <span className={`text-lg font-semibold ${peakCo >= 50 ? 'text-[#B91C1C]' : 'text-[#0F172A]'}`}>
              {peakCo.toFixed(0)} <span className="text-[11px] font-normal text-[#64748B]">CO</span>
            </span>
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-[#475569]">
            Peak CO₂ {peakCo2} ppm · Siren: {sirenMode}
          </div>
        </div>
      </section>

      {/* Main Split: History Chart + Per-Room Threshold & Hysteresis Panel */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Left: Live SVG History Chart */}
        <div className="xl:col-span-8 bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                {selectedRoom.name} · {meta.label}
              </h2>
              <p className="text-xs text-[#64748B] font-mono">
                {selectedRoom.nodeId} · Last 4 hours · {selectedRoom.certifiedAlarmType}
              </p>
            </div>
            <div className="flex flex-wrap gap-1 bg-[#F1F5F9] p-1 rounded-md">
              {(Object.keys(METRIC_META) as MetricKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveMetric(key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeMetric === key
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {METRIC_META[key].shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="relative flex-1 min-h-[240px]">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-auto block cursor-crosshair select-none"
              onMouseLeave={() => setHoverIdx(null)}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const relX = ((e.clientX - rect.left) / rect.width) * W;
                const ratio = (relX - padL) / plotW;
                const idx = Math.round(ratio * (chartData.pts.length - 1));
                if (idx >= 0 && idx < chartData.pts.length) setHoverIdx(idx);
              }}
            >
              {/* Horizontal grid lines */}
              {yTicks.map((val, i) => {
                const y = toY(val);
                return (
                  <g key={i}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={W - padR}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-[#64748B] font-mono"
                      fontSize="10"
                    >
                      {activeMetric === 'pm25' || activeMetric === 'temp' || activeMetric === 'lel'
                        ? val.toFixed(1)
                        : Math.round(val)}
                    </text>
                  </g>
                );
              })}

              {/* Hysteresis band fill when both ON and OFF thresholds exist */}
              {chartData.threshOn !== null && chartData.threshOff !== null && (
                <rect
                  x={padL}
                  y={Math.min(toY(chartData.threshOn), toY(chartData.threshOff))}
                  width={plotW}
                  height={Math.abs(toY(chartData.threshOff) - toY(chartData.threshOn))}
                  fill="#0F766E"
                  fillOpacity="0.06"
                />
              )}

              {/* Threshold ON line */}
              {chartData.threshOn !== null && (
                <g>
                  <line
                    x1={padL}
                    y1={toY(chartData.threshOn)}
                    x2={W - padR}
                    y2={toY(chartData.threshOn)}
                    stroke={activeMetric === 'co' || activeMetric === 'lel' ? '#B91C1C' : '#B45309'}
                    strokeDasharray="5 4"
                    strokeWidth="1.25"
                  />
                  <text
                    x={W - padR - 4}
                    y={toY(chartData.threshOn) - 5}
                    textAnchor="end"
                    className="font-mono"
                    fill={activeMetric === 'co' || activeMetric === 'lel' ? '#B91C1C' : '#B45309'}
                    fontSize="10"
                  >
                    {activeMetric === 'co' || activeMetric === 'lel' ? 'ALARM' : 'ON'} {chartData.threshOn}{' '}
                    {meta.unit}
                  </text>
                </g>
              )}

              {/* Threshold OFF line (hysteresis release) */}
              {chartData.threshOff !== null && (
                <g>
                  <line
                    x1={padL}
                    y1={toY(chartData.threshOff)}
                    x2={W - padR}
                    y2={toY(chartData.threshOff)}
                    stroke="#0F766E"
                    strokeDasharray="2 4"
                    strokeWidth="1"
                  />
                  <text
                    x={W - padR - 4}
                    y={toY(chartData.threshOff) + 12}
                    textAnchor="end"
                    className="font-mono fill-[#0F766E]"
                    fontSize="9.5"
                  >
                    OFF {chartData.threshOff} {meta.unit}
                  </text>
                </g>
              )}

              {/* Data area & curve */}
              <path d={areaPath} fill={meta.color} fillOpacity="0.08" />
              <path d={linePath} fill="none" stroke={meta.color} strokeWidth="2" strokeLinejoin="round" />

              {/* X-axis labels */}
              {chartData.pts.map((pt, i) =>
                i % 4 === 0 || i === chartData.pts.length - 1 ? (
                  <text
                    key={pt.time + i}
                    x={toX(i)}
                    y={H - 8}
                    textAnchor="middle"
                    className="fill-[#64748B] font-mono"
                    fontSize="10"
                  >
                    {pt.time}
                  </text>
                ) : null
              )}

              {/* Interactive Hover Crosshair */}
              {hoverIdx !== null && activeHover && (
                <g>
                  <line
                    x1={toX(hoverIdx)}
                    y1={padT}
                    x2={toX(hoverIdx)}
                    y2={padT + plotH}
                    stroke="#94A3B8"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <circle
                    cx={toX(hoverIdx)}
                    cy={toY(activeHover[activeMetric])}
                    r="4"
                    fill="#FFFFFF"
                    stroke={meta.color}
                    strokeWidth="2"
                  />
                </g>
              )}
            </svg>

            {activeHover && (
              <div className="mt-2 flex items-center justify-between text-xs font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded px-3 py-1.5 text-[#0F172A] tabular-nums">
                <span>Time {activeHover.time}</span>
                <span>
                  {meta.shortLabel}: <strong>{activeHover[activeMetric]}</strong> {meta.unit}
                </span>
                <span>
                  T {activeHover.temp}°C · RH {activeHover.rh}%
                </span>
              </div>
            )}
          </div>

          <div className="mt-3 pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
            <span className="inline-flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#0F766E]" />
              Shaded band shows hysteresis dead-band preventing rapid damper/fan cycling.
            </span>
            <span className="font-mono tabular-nums">
              Damper: {selectedRoom.damperPct}% · Exhaust Fan: {selectedRoom.exhaustFanOn ? 'ON' : 'OFF'}
            </span>
          </div>
        </div>

        {/* Right: Adjustable Per-Room Thresholds & Hysteresis */}
        <div className="xl:col-span-4 bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <h2 className="text-base font-semibold text-[#0F172A]">Room Thresholds</h2>
              <select
                aria-label="Select room"
                value={selectedRoom.id}
                onChange={(e) => onSelectRoom(e.target.value)}
                className="text-xs font-medium bg-[#F8FAFC] border border-[#CBD5E1] rounded-md px-2 py-1 text-[#0F172A]"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-xs text-[#64748B] mb-4">
              Ventilation starts at ON threshold and stops only after dropping below ON − Hysteresis.
            </p>

            <div className="space-y-4">
              {/* CO2 */}
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-[#0F172A]">CO₂ Start Threshold</span>
                  <span className="font-mono tabular-nums text-[#0F766E]">
                    {selectedRoom.thresholds.co2On} ppm
                  </span>
                </div>
                <input
                  type="range"
                  className="eng-slider"
                  min={650}
                  max={1400}
                  step={25}
                  value={selectedRoom.thresholds.co2On}
                  onChange={(e) => onUpdateThreshold(selectedRoom.id, 'co2On', Number(e.target.value))}
                />
                <div className="flex justify-between text-[11px] text-[#64748B] mt-1.5 font-mono tabular-nums">
                  <span>Hysteresis: {selectedRoom.thresholds.co2Hyst} ppm</span>
                  <span>Off at {selectedRoom.thresholds.co2On - selectedRoom.thresholds.co2Hyst} ppm</span>
                </div>
                <input
                  type="range"
                  className="eng-slider mt-1"
                  min={50}
                  max={350}
                  step={25}
                  value={selectedRoom.thresholds.co2Hyst}
                  onChange={(e) => onUpdateThreshold(selectedRoom.id, 'co2Hyst', Number(e.target.value))}
                />
              </div>

              {/* PM2.5 */}
              <div className="pt-3 border-t border-[#F1F5F9]">
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-[#0F172A]">PM2.5 Start Threshold</span>
                  <span className="font-mono tabular-nums text-[#0F766E]">
                    {selectedRoom.thresholds.pm25On} µg/m³
                  </span>
                </div>
                <input
                  type="range"
                  className="eng-slider"
                  min={8}
                  max={45}
                  step={1}
                  value={selectedRoom.thresholds.pm25On}
                  onChange={(e) => onUpdateThreshold(selectedRoom.id, 'pm25On', Number(e.target.value))}
                />
                <div className="flex justify-between text-[11px] text-[#64748B] mt-1 font-mono tabular-nums">
                  <span>Hysteresis: {selectedRoom.thresholds.pm25Hyst} µg/m³</span>
                  <span>Off at {selectedRoom.thresholds.pm25On - selectedRoom.thresholds.pm25Hyst} µg/m³</span>
                </div>
              </div>

              {/* Humidity */}
              <div className="pt-3 border-t border-[#F1F5F9]">
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-[#0F172A]">Humidity Start Threshold</span>
                  <span className="font-mono tabular-nums text-[#0F766E]">
                    {selectedRoom.thresholds.rhOn}% RH
                  </span>
                </div>
                <input
                  type="range"
                  className="eng-slider"
                  min={45}
                  max={80}
                  step={1}
                  value={selectedRoom.thresholds.rhOn}
                  onChange={(e) => onUpdateThreshold(selectedRoom.id, 'rhOn', Number(e.target.value))}
                />
                <div className="flex justify-between text-[11px] text-[#64748B] mt-1 font-mono tabular-nums">
                  <span>Hysteresis: {selectedRoom.thresholds.rhHyst}%</span>
                  <span>Off at {selectedRoom.thresholds.rhOn - selectedRoom.thresholds.rhHyst}%</span>
                </div>
              </div>

              {/* Fixed Safety Evacuation Setpoints */}
              <div className="pt-3 border-t border-[#E2E8F0]">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#991B1B] mb-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Hard Safety Trip Levels (Locked)
                </div>
                <div className="flex justify-between text-xs font-mono tabular-nums text-[#475569]">
                  <span>CO Evac: ≥ {selectedRoom.thresholds.coAlarm} ppm</span>
                  <span>Gas: ≥ {selectedRoom.thresholds.lelAlarm}% LEL</span>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('firmware')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-[#0F766E] text-white hover:bg-[#0D5E58] transition-colors cursor-pointer"
          >
            Export Home Assistant YAML Config
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Live Room Telemetry Matrix Table */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">All Rooms Live Telemetry</h2>
            <p className="text-xs text-[#64748B]">
              Select any room row to inspect its 4-hour curve, or add and connect new ESP32 sensor nodes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {sirenMode !== 'STANDBY' && (
              <div className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#B91C1C]">
                <Volume2 className="w-4 h-4" />
                Siren Active: {sirenMode}
              </div>
            )}
            <button
              type="button"
              onClick={onAddRoom}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#0F766E] text-white hover:bg-[#0D5E58] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Room / Sensor
            </button>
          </div>
        </div>
        <div className="overflow-x-auto clean-scroll">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                <th className="py-2.5 px-4 font-semibold">Room / Node</th>
                <th className="py-2.5 px-3 font-semibold text-right">CO₂ (ppm)</th>
                <th className="py-2.5 px-3 font-semibold text-right">VOC (idx)</th>
                <th className="py-2.5 px-3 font-semibold text-right">PM2.5 (µg/m³)</th>
                <th className="py-2.5 px-3 font-semibold text-right">CO (ppm)</th>
                <th className="py-2.5 px-3 font-semibold text-right">Gas (% LEL)</th>
                <th className="py-2.5 px-3 font-semibold text-right">T / RH</th>
                <th className="py-2.5 px-3 font-semibold text-right">Damper / Fan</th>
                <th className="py-2.5 px-3 font-semibold">State</th>
                <th className="py-2.5 px-4 font-semibold text-right">Sensor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] tabular-nums">
              {rooms.map((room) => {
                const isSelected = room.id === selectedRoomId;
                const isCritical =
                  room.certifiedAlarmTriggered ||
                  room.readings.co >= room.thresholds.coAlarm ||
                  room.readings.lel >= room.thresholds.lelAlarm;
                const isWarning =
                  room.offline ||
                  room.sensorFault !== null ||
                  room.readings.co2 >= room.thresholds.co2On;

                return (
                  <tr
                    key={room.id}
                    onClick={() => onSelectRoom(room.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#0F766E]/6'
                        : isCritical
                          ? 'bg-[#FEF2F2]'
                          : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#0F172A]">{room.name}</div>
                      <div className="text-[11px] font-mono text-[#64748B]">
                        {room.nodeId} · {room.floor} · {room.wifiRssi} dBm
                      </div>
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono font-medium ${
                        room.offline
                          ? 'text-[#94A3B8]'
                          : room.readings.co2 >= room.thresholds.co2On
                            ? 'text-[#B45309]'
                            : 'text-[#0F172A]'
                      }`}
                    >
                      {room.offline ? '—' : room.readings.co2}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#0F172A]">
                      {room.offline ? '—' : room.readings.voc}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#0F172A]">
                      {room.offline ? '—' : room.readings.pm25.toFixed(1)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono font-medium ${
                        room.readings.co >= room.thresholds.coAlarm
                          ? 'text-[#B91C1C]'
                          : room.readings.co >= room.thresholds.coWarn
                            ? 'text-[#B45309]'
                            : 'text-[#0F172A]'
                      }`}
                    >
                      {room.offline ? '—' : room.readings.co.toFixed(1)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono font-medium ${
                        room.readings.lel >= room.thresholds.lelAlarm
                          ? 'text-[#B91C1C]'
                          : 'text-[#0F172A]'
                      }`}
                    >
                      {room.offline
                        ? '—'
                        : room.hasCombustibleSensor
                          ? room.readings.lel.toFixed(1)
                          : 'n/a'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#475569]">
                      {room.offline ? '—' : `${room.readings.temp.toFixed(1)}° / ${room.readings.rh.toFixed(0)}%`}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#475569]">
                      {relayFrozen ? (
                        <span className="text-[#B91C1C] font-semibold">FROZEN</span>
                      ) : (
                        `${room.damperPct}% · ${room.exhaustFanOn ? 'Fan ON' : 'Idle'}`
                      )}
                    </td>
                    <td className="py-3 px-3 font-medium whitespace-nowrap">
                      {isCritical ? (
                        <span className="text-[#B91C1C]">✖ Evacuate</span>
                      ) : room.offline ? (
                        <span className="text-[#B45309]">▲ Offline</span>
                      ) : room.sensorFault ? (
                        <span className="text-[#B45309]">▲ Fault</span>
                      ) : isWarning ? (
                        <span className="text-[#B45309]">▲ Ventilating</span>
                      ) : (
                        <span className="text-[#15803D]">● Nominal</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditRoom(room);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
                      >
                        <Settings2 className="w-3 h-3" />
                        {room.connectionMode === 'mqtt_ws'
                          ? 'MQTT'
                          : room.connectionMode === 'serial_usb'
                            ? 'USB'
                            : 'Manage'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Hardware Reference Pair */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden flex flex-col">
          <div className="aspect-[16/9] bg-[#F1F5F9] overflow-hidden">
            <img
              src="/src/assets/images/hrv_home_ventilation_cutaway_1798406003510.jpg"
              alt="Whole-home HRV supply and exhaust ventilation ductwork cutaway"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-5 flex-1 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Whole-Home Balanced Ventilation Blueprint
              </h3>
              <p className="text-xs text-[#64748B] mt-1">
                Dedicated fresh-air supply to living spaces and bedrooms, continuous extract from
                wet/utility zones, routed via a licensed HVAC contractor to a central EC HRV.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('architecture')}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E] hover:text-[#0D5E58] cursor-pointer"
            >
              Inspect System Architecture
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden flex flex-col">
          <div className="aspect-[16/9] bg-[#F1F5F9] overflow-hidden">
            <img
              src="/src/assets/images/esp32_air_node_hardware_1798406004111.jpg"
              alt="ESP32-S3 wall-mounted room sensor node enclosure cutaway"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-5 flex-1 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                ESP32-S3 Multi-Sensor Room Node Hardware
              </h3>
              <p className="text-xs text-[#64748B] mt-1">
                Louvered UL94 V-0 enclosure separating the precision SHT45 temperature pocket from
                the ESP32-S3 Wi-Fi radio and heated gas sensing elements.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('wiring')}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E] hover:text-[#0D5E58] cursor-pointer"
            >
              Open Wiring Diagrams &amp; Pin Tables
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
