import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreError';
import {
  RoomFloor,
  RoomHistoryPoint,
  RoomState,
  SensorConnectionMode,
  StoredRoomInput,
  ThresholdConfig,
} from '../types/system';

const ALLOWED_FLOORS: RoomFloor[] = ['Ground', 'Upper', 'Service', 'Basement', 'Attic'];
const ALLOWED_MODES: SensorConnectionMode[] = ['mqtt_ws', 'serial_usb', 'simulated'];

export function sanitizeSlug(input: string, maxLen: number): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, maxLen) || 'room';
}

export function sanitizeId(input: string, maxLen: number): string {
  return input
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen) || 'node-01';
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function sanitizeThresholds(t: ThresholdConfig): ThresholdConfig {
  return {
    co2On: Math.round(clamp(t.co2On, 500, 2500)),
    co2Hyst: Math.round(clamp(t.co2Hyst, 25, 500)),
    pm25On: Number(clamp(t.pm25On, 5, 150).toFixed(1)),
    pm25Hyst: Number(clamp(t.pm25Hyst, 1, 50).toFixed(1)),
    vocOn: Math.round(clamp(t.vocOn, 50, 500)),
    vocHyst: Math.round(clamp(t.vocHyst, 10, 150)),
    rhOn: Math.round(clamp(t.rhOn, 30, 90)),
    rhHyst: Math.round(clamp(t.rhHyst, 2, 25)),
    coWarn: Math.round(clamp(t.coWarn, 5, 50)),
    coAlarm: Math.round(clamp(t.coAlarm, 20, 150)),
    lelAlarm: Number(clamp(t.lelAlarm, 5, 25).toFixed(1)),
  };
}

export function buildEmptyHistory(
  baseCo2 = 520,
  baseVoc = 92,
  basePm25 = 4.2,
  baseTemp = 21.0,
  baseRh = 45.0
): RoomHistoryPoint[] {
  const pts: RoomHistoryPoint[] = [];
  const now = new Date();
  for (let i = 23; i >= 0; i--) {
    const dt = new Date(now.getTime() - i * 10 * 60 * 1000);
    const time = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    const wave = Math.sin(i * 0.4);
    pts.push({
      time,
      co2: Math.round(baseCo2 + wave * 35),
      voc: Math.round(baseVoc + wave * 8),
      pm25: Number(Math.max(1.0, basePm25 + Math.abs(wave) * 1.4).toFixed(1)),
      co: 0.2,
      lel: 0,
      temp: Number((baseTemp + wave * 0.3).toFixed(1)),
      rh: Number((baseRh + wave * 1.2).toFixed(1)),
    });
  }
  return pts;
}

export async function syncUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Homeowner').slice(0, 80);
  const email = (user.email || 'user@local').slice(0, 160);
  const photoURL = user.photoURL ? user.photoURL.slice(0, 500) : '';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        ...(photoURL ? { photoURL } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        email,
        ...(photoURL ? { photoURL } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserRooms(uid: string): Promise<RoomState[]> {
  const path = 'rooms';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const thresholds = sanitizeThresholds(data.thresholds as ThresholdConfig);
      const isConnected = Boolean(data.sensorConnected);
      return {
        id: String(data.id),
        name: String(data.name),
        zone: String(data.zone),
        nodeId: String(data.nodeId),
        floor: (ALLOWED_FLOORS.includes(data.floor) ? data.floor : 'Ground') as RoomFloor,
        hasCombustibleSensor: Boolean(data.hasCombustibleSensor),
        certifiedAlarmType: String(data.certifiedAlarmType || 'EN 14604 Smoke + EN 50291 CO'),
        connectionMode: (ALLOWED_MODES.includes(data.connectionMode)
          ? data.connectionMode
          : 'simulated') as SensorConnectionMode,
        brokerUrl: String(data.brokerUrl || ''),
        mqttTopic: String(data.mqttTopic || ''),
        sensorConnected: isConnected,
        thresholds,
        readings: { co2: 520, voc: 90, pm25: 4.5, co: 0.2, lel: 0, temp: 21.0, rh: 45.0 },
        history: buildEmptyHistory(520, 90, 4.5, 21.0, 45.0),
        damperPct: 30,
        exhaustFanOn: false,
        sensorFault: null,
        offline: !isConnected && data.connectionMode !== 'simulated',
        lastSeenSec: isConnected ? 4 : 0,
        batteryPct: 100,
        certifiedAlarmTriggered: false,
        wifiRssi: -58,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveRoomRecord(uid: string, input: StoredRoomInput): Promise<void> {
  const safeId = sanitizeId(input.id, 64);
  const path = `rooms/${safeId}`;
  const ref = doc(db, 'rooms', safeId);
  const payload = {
    id: safeId,
    ownerId: uid,
    name: input.name.trim().slice(0, 60) || 'Unnamed Room',
    zone: sanitizeSlug(input.zone || input.name, 48),
    nodeId: sanitizeId(input.nodeId, 40),
    floor: ALLOWED_FLOORS.includes(input.floor) ? input.floor : 'Ground',
    hasCombustibleSensor: Boolean(input.hasCombustibleSensor),
    certifiedAlarmType: input.certifiedAlarmType.trim().slice(0, 100) || 'EN 14604 Smoke + EN 50291 CO',
    connectionMode: ALLOWED_MODES.includes(input.connectionMode) ? input.connectionMode : 'simulated',
    brokerUrl: input.brokerUrl.trim().slice(0, 180),
    mqttTopic: input.mqttTopic.trim().slice(0, 120),
    sensorConnected: Boolean(input.sensorConnected),
    thresholds: sanitizeThresholds(input.thresholds),
  };

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: payload.name,
        zone: payload.zone,
        nodeId: payload.nodeId,
        floor: payload.floor,
        hasCombustibleSensor: payload.hasCombustibleSensor,
        certifiedAlarmType: payload.certifiedAlarmType,
        connectionMode: payload.connectionMode,
        brokerUrl: payload.brokerUrl,
        mqttTopic: payload.mqttTopic,
        sensorConnected: payload.sensorConnected,
        thresholds: payload.thresholds,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateRoomThresholdsInDb(
  roomId: string,
  thresholds: ThresholdConfig
): Promise<void> {
  const safeId = sanitizeId(roomId, 64);
  const path = `rooms/${safeId}`;
  try {
    await updateDoc(doc(db, 'rooms', safeId), {
      thresholds: sanitizeThresholds(thresholds),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRoomRecord(roomId: string): Promise<void> {
  const safeId = sanitizeId(roomId, 64);
  const path = `rooms/${safeId}`;
  try {
    await deleteDoc(doc(db, 'rooms', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleRooms(uid: string, sampleRooms: RoomState[]): Promise<void> {
  const batch = writeBatch(db);
  for (const room of sampleRooms.slice(0, 10)) {
    const safeId = sanitizeId(`${uid.slice(0, 8)}-${room.id}`, 64);
    const ref = doc(db, 'rooms', safeId);
    batch.set(ref, {
      id: safeId,
      ownerId: uid,
      name: room.name.slice(0, 60),
      zone: sanitizeSlug(room.zone, 48),
      nodeId: sanitizeId(room.nodeId, 40),
      floor: ALLOWED_FLOORS.includes(room.floor) ? room.floor : 'Ground',
      hasCombustibleSensor: Boolean(room.hasCombustibleSensor),
      certifiedAlarmType: room.certifiedAlarmType.slice(0, 100),
      connectionMode: 'simulated' as SensorConnectionMode,
      brokerUrl: 'wss://10.30.0.10:8084/mqtt',
      mqttTopic: `airsafe/${sanitizeSlug(room.zone, 48)}`,
      sensorConnected: true,
      thresholds: sanitizeThresholds(room.thresholds),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'rooms');
  }
}

export async function fetchMaintenanceLogs(uid: string): Promise<Record<string, string>> {
  const path = 'maintenanceLogs';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const out: Record<string, string> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      if (data.taskId && data.completedDate) {
        out[String(data.taskId)] = String(data.completedDate);
      }
    });
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleMaintenanceLogInDb(
  uid: string,
  taskId: string,
  currentlyDone: boolean
): Promise<string | null> {
  const docId = sanitizeId(`${uid.slice(0, 12)}_${taskId}`, 128);
  const path = `maintenanceLogs/${docId}`;
  const ref = doc(db, 'maintenanceLogs', docId);
  try {
    if (currentlyDone) {
      await deleteDoc(ref);
      return null;
    }
    const today = new Date().toISOString().slice(0, 10);
    await setDoc(ref, {
      ownerId: uid,
      taskId: sanitizeId(taskId, 40),
      completedDate: today,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return today;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearAllMaintenanceLogsInDb(uid: string): Promise<void> {
  const path = 'maintenanceLogs';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
