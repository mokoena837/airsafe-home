import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  Radio,
  Trash2,
  Usb,
  Wifi,
  X,
} from 'lucide-react';
import { sanitizeId, sanitizeSlug } from '../lib/roomService';
import {
  RoomFloor,
  RoomState,
  SensorConnectionMode,
  StoredRoomInput,
} from '../types/system';

interface AddRoomSensorModalProps {
  open: boolean;
  editingRoom: RoomState | null;
  existingCount: number;
  onClose: () => void;
  onSave: (input: StoredRoomInput) => Promise<void>;
  onDelete?: (roomId: string) => Promise<void>;
  onSerialConnected?: (roomId: string, portInfo: string) => void;
}

const FLOORS: RoomFloor[] = ['Ground', 'Upper', 'Service', 'Basement', 'Attic'];

const DEFAULT_THRESHOLDS = {
  co2On: 900,
  co2Hyst: 150,
  pm25On: 15,
  pm25Hyst: 5,
  vocOn: 180,
  vocHyst: 40,
  rhOn: 60,
  rhHyst: 8,
  coWarn: 25,
  coAlarm: 50,
  lelAlarm: 10,
};

export const AddRoomSensorModal: React.FC<AddRoomSensorModalProps> = ({
  open,
  editingRoom,
  existingCount,
  onClose,
  onSave,
  onDelete,
  onSerialConnected,
}) => {
  const [name, setName] = useState('');
  const [floor, setFloor] = useState<RoomFloor>('Ground');
  const [nodeId, setNodeId] = useState('');
  const [certifiedAlarmType, setCertifiedAlarmType] = useState('EN 14604 Smoke + EN 50291 CO');
  const [hasCombustibleSensor, setHasCombustibleSensor] = useState(false);

  const [connectionMode, setConnectionMode] = useState<SensorConnectionMode>('mqtt_ws');
  const [brokerUrl, setBrokerUrl] = useState('wss://10.30.0.10:8084/mqtt');
  const [mqttTopic, setMqttTopic] = useState('');
  const [sensorConnected, setSensorConnected] = useState(false);

  const [co2On, setCo2On] = useState(900);
  const [co2Hyst, setCo2Hyst] = useState(150);
  const [pm25On, setPm25On] = useState(15);
  const [rhOn, setRhOn] = useState(60);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copiedYaml, setCopiedYaml] = useState(false);
  const [step, setStep] = useState<'form' | 'provision'>('form');
  const [savedSnapshot, setSavedSnapshot] = useState<StoredRoomInput | null>(null);

  useEffect(() => {
    if (!open) return;
    setSaveError(null);
    setTestResult(null);
    setStep('form');
    setSavedSnapshot(null);

    if (editingRoom) {
      setName(editingRoom.name);
      setFloor(editingRoom.floor);
      setNodeId(editingRoom.nodeId);
      setCertifiedAlarmType(editingRoom.certifiedAlarmType);
      setHasCombustibleSensor(editingRoom.hasCombustibleSensor);
      setConnectionMode(editingRoom.connectionMode || 'simulated');
      setBrokerUrl(editingRoom.brokerUrl || 'wss://10.30.0.10:8084/mqtt');
      setMqttTopic(editingRoom.mqttTopic || `airsafe/${editingRoom.zone}`);
      setSensorConnected(editingRoom.sensorConnected ?? !editingRoom.offline);
      setCo2On(editingRoom.thresholds.co2On);
      setCo2Hyst(editingRoom.thresholds.co2Hyst);
      setPm25On(editingRoom.thresholds.pm25On);
      setRhOn(editingRoom.thresholds.rhOn);
    } else {
      const nextNum = String(existingCount + 1).padStart(2, '0');
      setName('');
      setFloor('Ground');
      setNodeId(`esp32-node-${nextNum}`);
      setCertifiedAlarmType('EN 14604 Smoke + EN 50291 CO');
      setHasCombustibleSensor(false);
      setConnectionMode('mqtt_ws');
      setBrokerUrl('wss://10.30.0.10:8084/mqtt');
      setMqttTopic('');
      setSensorConnected(false);
      setCo2On(900);
      setCo2Hyst(150);
      setPm25On(15);
      setRhOn(60);
    }
  }, [open, editingRoom, existingCount]);

  const zoneSlug = useMemo(() => {
    const clean = sanitizeSlug(name || 'new_room', 40);
    return clean.startsWith('zone_') ? clean : `zone_${clean}`;
  }, [name]);

  const effectiveTopic = mqttTopic.trim() || `airsafe/${zoneSlug}`;

  const handleTestMqtt = () => {
    setTestResult(null);
    const trimmed = brokerUrl.trim();
    if (!trimmed.startsWith('ws://') && !trimmed.startsWith('wss://')) {
      setTestResult({
        ok: false,
        msg: 'Enter a WebSocket MQTT URL starting with ws:// or wss:// (e.g., wss://10.30.0.10:8084/mqtt).',
      });
      return;
    }

    if (window.location.protocol === 'https:' && trimmed.startsWith('ws://')) {
      setTestResult({
        ok: false,
        msg: 'HTTPS pages block insecure ws:// links. Use wss:// with your local CA certificate, or switch to Simulated mode for bench preview.',
      });
      return;
    }

    setTesting(true);
    let settled = false;
    try {
      const ws = new WebSocket(trimmed);
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        ws.close();
        setTesting(false);
        setSensorConnected(false);
        setTestResult({
          ok: false,
          msg: 'Connection timed out (4 s). Confirm your local broker is reachable on this network, or save now and finish pairing on your LAN.',
        });
      }, 4000);

      ws.onopen = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        ws.close();
        setTesting(false);
        setSensorConnected(true);
        setTestResult({
          ok: true,
          msg: `WebSocket handshake succeeded with ${trimmed}. Ready to subscribe to ${effectiveTopic}/#.`,
        });
      };

      ws.onerror = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        setTesting(false);
        setSensorConnected(false);
        setTestResult({
          ok: false,
          msg: 'Could not reach broker from this browser. Save this room profile now to store its credentials and YAML snippet, or pick Simulated mode.',
        });
      };
    } catch {
      setTesting(false);
      setTestResult({
        ok: false,
        msg: 'Invalid WebSocket URL format.',
      });
    }
  };

  const handleConnectSerial = async () => {
    setTestResult(null);
    const nav = navigator as Navigator & {
      serial?: { requestPort: () => Promise<{ open: (opts: { baudRate: number }) => Promise<void>; getInfo?: () => { usbVendorId?: number; usbProductId?: number } }> };
    };
    if (!nav.serial) {
      setTestResult({
        ok: false,
        msg: 'Web Serial is not supported in this browser or iframe. Open in desktop Chrome/Edge over HTTPS, or use Local MQTT / Simulated mode.',
      });
      return;
    }

    setTesting(true);
    try {
      const port = await nav.serial.requestPort();
      const info = port.getInfo?.() || {};
      const label = `USB VID:${info.usbVendorId ?? 'n/a'} PID:${info.usbProductId ?? 'n/a'}`;
      setSensorConnected(true);
      setTestResult({
        ok: true,
        msg: `Paired ESP32 serial port (${label}). Click Save Room to persist.`,
      });
      if (editingRoom) {
        onSerialConnected?.(editingRoom.id, label);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Serial port selection cancelled.';
      setTestResult({ ok: false, msg });
    } finally {
      setTesting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setSaveError('Please enter a room name (for example, Nursery or Dining Room).');
      return;
    }

    const safeId = editingRoom
      ? editingRoom.id
      : sanitizeId(`${zoneSlug}-${Date.now().toString(36).slice(-4)}`, 64);

    const payload: StoredRoomInput = {
      id: safeId,
      name: trimmedName.slice(0, 60),
      zone: zoneSlug,
      nodeId: sanitizeId(nodeId || `esp32-${zoneSlug}`, 40),
      floor,
      hasCombustibleSensor,
      certifiedAlarmType: certifiedAlarmType.trim() || 'EN 14604 Smoke + EN 50291 CO',
      connectionMode,
      brokerUrl: connectionMode === 'mqtt_ws' ? brokerUrl.trim() : '',
      mqttTopic: effectiveTopic,
      sensorConnected: connectionMode === 'simulated' ? true : sensorConnected,
      thresholds: {
        ...(editingRoom?.thresholds || DEFAULT_THRESHOLDS),
        co2On,
        co2Hyst,
        pm25On,
        rhOn,
      },
    };

    setSaving(true);
    try {
      await onSave(payload);
      setSavedSnapshot(payload);
      setStep('provision');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save room.');
    } finally {
      setSaving(false);
    }
  };

  const generatedYaml = savedSnapshot
    ? `substitutions:
  node_name: ${savedSnapshot.nodeId}
  room_id: ${savedSnapshot.zone}
  friendly_name: "${savedSnapshot.name} Air Node"

mqtt:
  broker: "${savedSnapshot.brokerUrl.replace(/^wss?:\/\//, '').split(':')[0] || '10.30.0.10'}"
  port: 8883
  topic_prefix: ${savedSnapshot.mqttTopic}
  username: !secret mqtt_user
  password: !secret mqtt_pass
  certificate_authority: !secret local_ca_pem

sensor:
  - platform: scd4x
    co2: { name: "CO2", state_topic: "${savedSnapshot.mqttTopic}/co2" }
  - platform: sen5x
    pm_2_5: { name: "PM2.5", state_topic: "${savedSnapshot.mqttTopic}/pm25" }
    voc: { name: "VOC", state_topic: "${savedSnapshot.mqttTopic}/voc" }
  - platform: sht4x
    temperature: { name: "Temp", state_topic: "${savedSnapshot.mqttTopic}/temp" }
    humidity: { name: "RH", state_topic: "${savedSnapshot.mqttTopic}/rh" }${
      savedSnapshot.hasCombustibleSensor
        ? `\n  - platform: ads1115\n    name: "Gas LEL"\n    state_topic: "${savedSnapshot.mqttTopic}/lel"`
        : ''
    }`
    : '';

  const handleCopyYaml = async () => {
    try {
      await navigator.clipboard.writeText(generatedYaml);
      setCopiedYaml(true);
      setTimeout(() => setCopiedYaml(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/45 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editingRoom ? 'Edit Room and Sensor Connection' : 'Add Room and Connect Sensor'}
        className="w-full max-w-[640px] bg-white border border-[#E2E8F0] rounded-lg overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              {step === 'provision'
                ? 'Room Saved — Sensor Provisioning Snippet'
                : editingRoom
                  ? `Manage Room · ${editingRoom.name}`
                  : 'Add Room & Connect ESP32 Sensor'}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              {step === 'provision'
                ? 'Paste this topic block into your ESP32 node firmware so telemetry routes directly to this room.'
                : 'Pair a live MQTT WebSocket sensor, USB Serial ESP32, or virtual sensor node.'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 'form' ? (
          <form onSubmit={handleSubmit} className="p-5 space-y-5 max-h-[78vh] overflow-y-auto clean-scroll">
            {saveError && (
              <div className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2">
                {saveError}
              </div>
            )}

            {/* Room Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">
                  Room Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  placeholder="e.g. Nursery, Dining Room"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-md text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">
                  Floor / Level
                </label>
                <select
                  value={floor}
                  onChange={(e) => setFloor(e.target.value as RoomFloor)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-md text-[#0F172A]"
                >
                  {FLOORS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">
                  ESP32 Node ID
                </label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={nodeId}
                  onChange={(e) => setNodeId(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#CBD5E1] rounded-md text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#0F172A] mb-1">
                  Certified Primary Alarm
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={certifiedAlarmType}
                  onChange={(e) => setCertifiedAlarmType(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-md text-[#0F172A]"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={hasCombustibleSensor}
                onChange={(e) => setHasCombustibleSensor(e.target.checked)}
                className="mt-0.5 accent-[#0F766E]"
              />
              <span>
                <strong className="text-[#0F172A]">Include combustible gas sensor (TGS2611 + ADS1115)</strong>{' '}
                — recommended for kitchens, boiler/utility rooms, and garages.
              </span>
            </label>

            {/* Sensor Connection Mode */}
            <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
              <div className="text-xs font-semibold text-[#0F172A]">Connect Sensor Method</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConnectionMode('mqtt_ws');
                    setTestResult(null);
                  }}
                  className={`p-3 rounded-md border text-left transition-colors cursor-pointer ${
                    connectionMode === 'mqtt_ws'
                      ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <Wifi className="w-4 h-4 mb-1.5" />
                  <div className="text-xs font-semibold">Local MQTT (WSS)</div>
                  <div className="text-[11px] opacity-80">Home Assistant LAN</div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setConnectionMode('serial_usb');
                    setTestResult(null);
                  }}
                  className={`p-3 rounded-md border text-left transition-colors cursor-pointer ${
                    connectionMode === 'serial_usb'
                      ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <Usb className="w-4 h-4 mb-1.5" />
                  <div className="text-xs font-semibold">USB Web Serial</div>
                  <div className="text-[11px] opacity-80">Direct ESP32 Cable</div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setConnectionMode('simulated');
                    setSensorConnected(true);
                    setTestResult({
                      ok: true,
                      msg: 'Virtual ESP32 sensor ready. Switch to MQTT or USB later once hardware is wired.',
                    });
                  }}
                  className={`p-3 rounded-md border text-left transition-colors cursor-pointer ${
                    connectionMode === 'simulated'
                      ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <Cpu className="w-4 h-4 mb-1.5" />
                  <div className="text-xs font-semibold">Simulated Node</div>
                  <div className="text-[11px] opacity-80">Test &amp; Design Now</div>
                </button>
              </div>

              {connectionMode === 'mqtt_ws' && (
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-3.5 space-y-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-1">
                      MQTT Broker WebSocket URL
                    </label>
                    <input
                      type="text"
                      maxLength={180}
                      value={brokerUrl}
                      onChange={(e) => setBrokerUrl(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-[#CBD5E1] rounded-md text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#475569] mb-1">
                      Room MQTT Topic Prefix
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      placeholder={`airsafe/${zoneSlug}`}
                      value={mqttTopic}
                      onChange={(e) => setMqttTopic(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-[#CBD5E1] rounded-md text-[#0F172A]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={testing}
                    onClick={handleTestMqtt}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#0F766E] bg-white text-[#0F766E] hover:bg-[#F0FDFA] cursor-pointer disabled:opacity-60"
                  >
                    <Radio className="w-3.5 h-3.5" />
                    {testing ? 'Testing Handshake…' : 'Test Broker Connection'}
                  </button>
                </div>
              )}

              {connectionMode === 'serial_usb' && (
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-[#475569]">
                    Plug your ESP32-S3 node into USB and pair directly via browser Web Serial
                    (Chrome/Edge).
                  </div>
                  <button
                    type="button"
                    disabled={testing}
                    onClick={handleConnectSerial}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#0F766E] bg-white text-[#0F766E] hover:bg-[#F0FDFA] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Usb className="w-3.5 h-3.5" />
                    Pair USB Device
                  </button>
                </div>
              )}

              {testResult && (
                <div
                  className={`text-xs rounded-md px-3 py-2 border ${
                    testResult.ok
                      ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                      : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                  }`}
                >
                  {testResult.msg}
                </div>
              )}
            </div>

            {/* Initial Ventilation Thresholds */}
            <div className="pt-4 border-t border-[#E2E8F0]">
              <div className="text-xs font-semibold text-[#0F172A] mb-3">
                Starting Ventilation Thresholds
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">CO₂ ON (ppm)</label>
                  <input
                    type="number"
                    min={500}
                    max={2500}
                    step={25}
                    value={co2On}
                    onChange={(e) => setCo2On(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 font-mono border border-[#CBD5E1] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">CO₂ Hyst.</label>
                  <input
                    type="number"
                    min={25}
                    max={500}
                    step={25}
                    value={co2Hyst}
                    onChange={(e) => setCo2Hyst(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 font-mono border border-[#CBD5E1] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">PM2.5 (µg/m³)</label>
                  <input
                    type="number"
                    min={5}
                    max={150}
                    value={pm25On}
                    onChange={(e) => setPm25On(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 font-mono border border-[#CBD5E1] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#64748B] mb-1">Humidity (%)</label>
                  <input
                    type="number"
                    min={30}
                    max={90}
                    value={rhOn}
                    onChange={(e) => setRhOn(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 font-mono border border-[#CBD5E1] rounded-md"
                  />
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
              <div>
                {editingRoom && onDelete && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onDelete(editingRoom.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove Room
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium rounded-md border border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-medium rounded-md bg-[#0F766E] text-white hover:bg-[#0D5E58] cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving…' : editingRoom ? 'Save Changes' : 'Save & Add Room'}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="p-5 space-y-4">
            <div className="text-xs text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] rounded-md px-3.5 py-2.5">
              <strong>{savedSnapshot?.name}</strong> saved to your account with node ID{' '}
              <span className="font-mono">{savedSnapshot?.nodeId}</span>.
            </div>
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-[#0F172A]">
                ESPHome Provisioning YAML Snippet
              </div>
              <button
                type="button"
                onClick={handleCopyYaml}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                {copiedYaml ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#15803D]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy YAML
                  </>
                )}
              </button>
            </div>
            <pre className="bg-[#0F172A] text-[#E2E8F0] p-4 rounded-md text-[11.5px] font-mono overflow-x-auto max-h-[260px] clean-scroll leading-relaxed">
              {generatedYaml}
            </pre>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium rounded-md bg-[#0F766E] text-white hover:bg-[#0D5E58] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
