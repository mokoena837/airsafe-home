export type NavSection =
  | 'live'
  | 'architecture'
  | 'bom'
  | 'wiring'
  | 'firmware'
  | 'alerts'
  | 'maintenance';

export type MetricKey = 'co2' | 'voc' | 'pm25' | 'co' | 'lel' | 'temp' | 'rh';

export type DrillMode =
  | 'normal'
  | 'elevated_co2'
  | 'high_co'
  | 'gas_leak'
  | 'smoke_detected'
  | 'sensor_fault'
  | 'node_offline'
  | 'power_cut';

export interface ThresholdConfig {
  co2On: number;
  co2Hyst: number;
  pm25On: number;
  pm25Hyst: number;
  vocOn: number;
  vocHyst: number;
  rhOn: number;
  rhHyst: number;
  coWarn: number;
  coAlarm: number;
  lelAlarm: number; // % LEL (combustible gas)
}

export interface RoomReadings {
  co2: number; // ppm
  voc: number; // Sensirion VOC index 0-500
  pm25: number; // ug/m3
  co: number; // ppm
  lel: number; // % LEL
  temp: number; // C
  rh: number; // %
}

export interface RoomHistoryPoint {
  time: string;
  co2: number;
  voc: number;
  pm25: number;
  co: number;
  lel: number;
  temp: number;
  rh: number;
}

export type RoomFloor = 'Ground' | 'Upper' | 'Service' | 'Basement' | 'Attic';

export type SensorConnectionMode = 'mqtt_ws' | 'serial_usb' | 'simulated';

export interface StoredRoomInput {
  id: string;
  name: string;
  zone: string;
  nodeId: string;
  floor: RoomFloor;
  hasCombustibleSensor: boolean;
  certifiedAlarmType: string;
  connectionMode: SensorConnectionMode;
  brokerUrl: string;
  mqttTopic: string;
  sensorConnected: boolean;
  thresholds: ThresholdConfig;
}

export interface RoomState {
  id: string;
  name: string;
  zone: string;
  nodeId: string;
  floor: RoomFloor;
  hasCombustibleSensor: boolean;
  readings: RoomReadings;
  history: RoomHistoryPoint[];
  thresholds: ThresholdConfig;
  damperPct: number; // 0-100% motorized vent damper
  exhaustFanOn: boolean;
  sensorFault: string | null;
  offline: boolean;
  lastSeenSec: number;
  batteryPct: number;
  certifiedAlarmType: string;
  certifiedAlarmTriggered: boolean;
  wifiRssi: number;
  connectionMode?: SensorConnectionMode;
  brokerUrl?: string;
  mqttTopic?: string;
  sensorConnected?: boolean;
}

export type BomCategory =
  | 'Sensor Node'
  | 'Certified Safety Alarms'
  | 'Local Hub & Networking'
  | 'Power & Battery Backup'
  | 'Ventilation & Actuation'
  | 'Wiring, Protection & Enclosures';

export interface BomItem {
  id: string;
  category: BomCategory;
  name: string;
  partSpec: string;
  unitPriceUsd: number;
  qtyMode: 'per_room' | 'fixed' | 'per_floor' | 'gas_zones' | 'damp_zones';
  baseQty: number;
  optional?: boolean;
  notes: string;
  supplierHint: string;
}

export interface ArchNodeSpec {
  id: string;
  label: string;
  subtitle: string;
  domain: 'Life Safety' | 'Field Sensing' | 'Network & Security' | 'Control Hub' | 'Actuation' | 'Power & Alerts';
  protocol: string;
  powerSource: string;
  security: string;
  failSafe: string;
  details: string;
}

export interface PinRow {
  gpio: string;
  signal: string;
  connectedTo: string;
  bus: string;
  voltage: string;
  pullConfig: string;
  notes: string;
}

export interface FirmwareFile {
  id: string;
  filename: string;
  label: string;
  language: 'yaml' | 'cpp' | 'conf' | 'bash' | 'md';
  description: string;
  content: string;
}

export interface AlertRuleSpec {
  id: string;
  condition: string;
  triggerThreshold: string;
  severity: 'Critical Evacuation' | 'High Fault' | 'Advisory';
  sirenPattern: string;
  relayAction: string;
  notificationChannels: string;
  escalation: string;
  quietHoursBypass: boolean;
}

export type MaintenanceCadence = 'Weekly' | 'Monthly' | 'Quarterly' | 'Annual' | 'End-of-Life';

export interface MaintenanceTask {
  id: string;
  cadence: MaintenanceCadence;
  component: string;
  task: string;
  acceptanceCriteria: string;
  procedure: string;
  estimatedMin: number;
  requiresPro?: boolean;
}
