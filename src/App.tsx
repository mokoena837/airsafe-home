import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  Activity,
  Bell,
  ClipboardCheck,
  Cpu,
  Download,
  FileCode2,
  ListChecks,
  LogOut,
  Menu,
  Network,
  Plus,
  X,
} from 'lucide-react';
import { AddRoomSensorModal } from './components/AddRoomSensorModal';
import { AlertsDashboardView } from './components/AlertsDashboardView';
import { ArchitectureView } from './components/ArchitectureView';
import { BomView } from './components/BomView';
import { FirmwareView } from './components/FirmwareView';
import { LoginPage } from './components/LoginPage';
import { MaintenanceView } from './components/MaintenanceView';
import { OverviewAndLiveView } from './components/OverviewAndLiveView';
import { SafetyDrillBanner } from './components/SafetyDrillBanner';
import { WiringView } from './components/WiringView';
import { FIRMWARE_FILES } from './data/firmwareFiles';
import { INITIAL_ROOMS } from './data/systemData';
import { auth } from './lib/firebase';
import {
  buildEmptyHistory,
  clearAllMaintenanceLogsInDb,
  deleteRoomRecord,
  fetchMaintenanceLogs,
  fetchUserRooms,
  saveRoomRecord,
  seedSampleRooms,
  syncUserProfile,
  toggleMaintenanceLogInDb,
  updateRoomThresholdsInDb,
} from './lib/roomService';
import {
  DrillMode,
  NavSection,
  RoomState,
  StoredRoomInput,
  ThresholdConfig,
} from './types/system';

const NAV_ITEMS: { id: NavSection; label: string; sub?: string; icon: typeof Activity }[] = [
  { id: 'live', label: 'Live Console', sub: 'Rooms & Sensors', icon: Activity },
  { id: 'architecture', label: '1. Architecture', sub: 'Diagram & Interlocks', icon: Network },
  { id: 'bom', label: '2. Parts & Costs', sub: 'Scalable BOM', icon: ListChecks },
  { id: 'wiring', label: '3. Wiring & Pinouts', sub: 'Schematics & GPIOs', icon: Cpu },
  { id: 'firmware', label: '4. Firmware & Hub', sub: 'ESP32 · MQTT · HA', icon: FileCode2 },
  { id: 'alerts', label: '5. Dashboard & Alerts', sub: 'Sirens & Routing', icon: Bell },
  { id: 'maintenance', label: '6. Calibration & Care', sub: 'Testing Checklist', icon: ClipboardCheck },
];

const SECTION_TITLE: Record<NavSection, string> = {
  live: 'Live Console & History',
  architecture: 'System Architecture Diagram',
  bom: 'Parts List & Cost Estimator',
  wiring: 'Wiring Diagrams & Pin Tables',
  firmware: 'Firmware & Hub Configuration',
  alerts: 'Dashboard & Alert Setup',
  maintenance: 'Calibration, Testing & Maintenance',
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [section, setSection] = useState<NavSection>('live');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [rooms, setRooms] = useState<RoomState[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [drillMode, setDrillMode] = useState<DrillMode>('normal');
  const [isSimRunning, setIsSimRunning] = useState(true);
  const [completedTasks, setCompletedTasks] = useState<Record<string, string>>({});
  const [hubBatteryPct, setHubBatteryPct] = useState<number>(100);

  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<RoomState | null>(null);

  const thresholdSaveTimers = useRef<Record<string, number>>({});

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load user profile, rooms, and maintenance logs from Firestore on sign-in
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setRooms([]);
      setCompletedTasks({});
      setSelectedRoomId('');
      return;
    }

    let cancelled = false;
    setDataLoading(true);
    (async () => {
      try {
        await syncUserProfile(user);
        const [loadedRooms, loadedLogs] = await Promise.all([
          fetchUserRooms(user.uid),
          fetchMaintenanceLogs(user.uid),
        ]);
        if (cancelled) return;
        setRooms(loadedRooms);
        setCompletedTasks(loadedLogs);
        if (loadedRooms.length > 0) {
          setSelectedRoomId(loadedRooms[0].id);
        }
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Clear debounce timers on unmount
  useEffect(() => {
    const timers = thresholdSaveTimers.current;
    return () => {
      Object.values(timers).forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const relayFrozen = drillMode === 'gas_leak' || drillMode === 'smoke_detected';
  const hubOnBattery = drillMode === 'power_cut';
  const sirenMode =
    drillMode === 'gas_leak' || drillMode === 'smoke_detected'
      ? 'TEMPORAL-3 EVAC'
      : drillMode === 'high_co'
        ? 'TEMPORAL-4 CO EVAC'
        : drillMode === 'sensor_fault'
          ? 'TROUBLE CHIRP'
          : drillMode === 'power_cut'
            ? 'AC LOSS CHIME'
            : 'STANDBY';

  const hrvSpeedPct = (() => {
    if (relayFrozen || hubOnBattery || rooms.length === 0) return 0;
    const online = rooms.filter((r) => !r.offline);
    if (online.length === 0) return 0;
    const maxDamper = Math.max(...online.map((r) => r.damperPct), 25);
    return Math.min(100, Math.max(25, Math.round(maxDamper * 0.9)));
  })();

  const applyDrillMode = (mode: DrillMode) => {
    setDrillMode(mode);
    setHubBatteryPct(mode === 'power_cut' ? 96 : 100);

    setRooms((prev) => {
      if (prev.length === 0) return prev;
      const firstId = prev[0].id;
      const gasRoomId = prev.find((r) => r.hasCombustibleSensor)?.id || firstId;
      const secondId = prev[1]?.id || firstId;

      return prev.map((r) => {
        const resetRoom: RoomState = {
          ...r,
          offline: mode === 'normal' ? r.connectionMode !== 'simulated' && !r.sensorConnected : false,
          sensorFault: null,
          certifiedAlarmTriggered: false,
          readings: {
            ...r.readings,
            co: 0.3,
            lel: 0.0,
            pm25: Math.min(r.readings.pm25, 11.4),
            co2: mode === 'normal' ? Math.min(r.readings.co2, 860) : r.readings.co2,
          },
        };

        if (mode === 'elevated_co2' && r.id === firstId) {
          resetRoom.readings.co2 = 1240;
          resetRoom.damperPct = 90;
          setSelectedRoomId(firstId);
        } else if (mode === 'gas_leak' && r.id === gasRoomId) {
          resetRoom.readings.lel = 14.8;
          resetRoom.certifiedAlarmTriggered = true;
          setSelectedRoomId(gasRoomId);
        } else if (mode === 'smoke_detected' && r.id === firstId) {
          resetRoom.readings.pm25 = 68.4;
          resetRoom.certifiedAlarmTriggered = true;
          setSelectedRoomId(firstId);
        } else if (mode === 'high_co' && r.id === gasRoomId) {
          resetRoom.readings.co = 84.0;
          resetRoom.certifiedAlarmTriggered = true;
          setSelectedRoomId(gasRoomId);
        } else if (mode === 'sensor_fault' && r.id === gasRoomId) {
          resetRoom.sensorFault = 'ZE07-CO CRC checksum failure ×3';
          setSelectedRoomId(gasRoomId);
        } else if (mode === 'node_offline' && r.id === secondId) {
          resetRoom.offline = true;
          resetRoom.lastSeenSec = 142;
          resetRoom.damperPct = 30;
          setSelectedRoomId(secondId);
        }

        if (mode === 'gas_leak' || mode === 'smoke_detected') {
          resetRoom.damperPct = r.damperPct;
          resetRoom.exhaustFanOn = r.exhaustFanOn;
        }
        return resetRoom;
      });
    });
  };

  // Live gentle simulation ticks respecting hysteresis and safety freeze
  useEffect(() => {
    if (!isSimRunning || !user || rooms.length === 0) return;
    const timer = window.setInterval(() => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      if (drillMode === 'power_cut') {
        setHubBatteryPct((b) => Math.max(15, b - 1));
      }

      setRooms((prev) =>
        prev.map((room) => {
          if (room.offline) return { ...room, lastSeenSec: room.lastSeenSec + 3 };

          const drift = (Math.random() - 0.5) * 2;
          let nextCo2 = Math.max(410, Math.round(room.readings.co2 + drift * 12));
          if (drillMode === 'elevated_co2' && room.id === prev[0]?.id) {
            nextCo2 = Math.min(1380, Math.max(1150, nextCo2));
          }
          const nextVoc = Math.max(50, Math.min(400, Math.round(room.readings.voc + drift * 3)));
          const nextPm25 = Number(
            Math.max(1.2, room.readings.pm25 + (Math.random() - 0.5) * 0.6).toFixed(1)
          );
          const nextRh = Number(
            Math.max(30, Math.min(82, room.readings.rh + (Math.random() - 0.5) * 0.4)).toFixed(1)
          );
          const nextTemp = Number(
            Math.max(15, Math.min(28, room.readings.temp + (Math.random() - 0.5) * 0.1)).toFixed(1)
          );

          let nextDamper = room.damperPct;
          let nextFan = room.exhaustFanOn;
          if (!relayFrozen && !hubOnBattery && !room.sensorFault) {
            const needVent =
              nextCo2 >= room.thresholds.co2On ||
              nextPm25 >= room.thresholds.pm25On ||
              nextRh >= room.thresholds.rhOn;
            const clearVent =
              nextCo2 <= room.thresholds.co2On - room.thresholds.co2Hyst &&
              nextPm25 <= room.thresholds.pm25On - room.thresholds.pm25Hyst &&
              nextRh <= room.thresholds.rhOn - room.thresholds.rhHyst;

            if (needVent) {
              nextDamper = Math.min(100, room.damperPct + 10);
              nextFan = room.floor === 'Service' || room.hasCombustibleSensor;
            } else if (clearVent) {
              nextDamper = Math.max(20, room.damperPct - 5);
              nextFan = false;
            }
          }

          const newPoint = {
            time: hhmm,
            co2: nextCo2,
            voc: nextVoc,
            pm25: nextPm25,
            co: room.readings.co,
            lel: room.readings.lel,
            temp: nextTemp,
            rh: nextRh,
          };

          return {
            ...room,
            readings: {
              ...room.readings,
              co2: nextCo2,
              voc: nextVoc,
              pm25: nextPm25,
              temp: nextTemp,
              rh: nextRh,
            },
            damperPct: nextDamper,
            exhaustFanOn: nextFan,
            lastSeenSec: 3,
            history: [...room.history.slice(1), newPoint],
          };
        })
      );
    }, 3000);

    return () => window.clearInterval(timer);
  }, [isSimRunning, user, rooms.length, drillMode, relayFrozen, hubOnBattery]);

  const handleUpdateThreshold = (
    roomId: string,
    key: keyof ThresholdConfig,
    value: number
  ) => {
    let nextThresholds: ThresholdConfig | null = null;
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== roomId) return r;
        nextThresholds = { ...r.thresholds, [key]: value };
        return { ...r, thresholds: nextThresholds };
      })
    );

    if (nextThresholds) {
      const captured = nextThresholds;
      if (thresholdSaveTimers.current[roomId]) {
        window.clearTimeout(thresholdSaveTimers.current[roomId]);
      }
      thresholdSaveTimers.current[roomId] = window.setTimeout(() => {
        void updateRoomThresholdsInDb(roomId, captured);
      }, 1000);
    }
  };

  const handleSaveRoom = async (input: StoredRoomInput) => {
    if (!user) return;
    await saveRoomRecord(user.uid, input);
    setRooms((prev) => {
      const exists = prev.find((r) => r.id === input.id);
      if (exists) {
        return prev.map((r) =>
          r.id === input.id
            ? {
                ...r,
                name: input.name,
                zone: input.zone,
                nodeId: input.nodeId,
                floor: input.floor,
                hasCombustibleSensor: input.hasCombustibleSensor,
                certifiedAlarmType: input.certifiedAlarmType,
                connectionMode: input.connectionMode,
                brokerUrl: input.brokerUrl,
                mqttTopic: input.mqttTopic,
                sensorConnected: input.sensorConnected,
                thresholds: input.thresholds,
                offline: input.connectionMode !== 'simulated' && !input.sensorConnected,
              }
            : r
        );
      }
      const newRoom: RoomState = {
        id: input.id,
        name: input.name,
        zone: input.zone,
        nodeId: input.nodeId,
        floor: input.floor,
        hasCombustibleSensor: input.hasCombustibleSensor,
        certifiedAlarmType: input.certifiedAlarmType,
        connectionMode: input.connectionMode,
        brokerUrl: input.brokerUrl,
        mqttTopic: input.mqttTopic,
        sensorConnected: input.sensorConnected,
        thresholds: input.thresholds,
        readings: { co2: 525, voc: 90, pm25: 4.1, co: 0.2, lel: 0, temp: 21.2, rh: 46.0 },
        history: buildEmptyHistory(525, 90, 4.1, 21.2, 46.0),
        damperPct: 30,
        exhaustFanOn: false,
        sensorFault: null,
        offline: input.connectionMode !== 'simulated' && !input.sensorConnected,
        lastSeenSec: input.sensorConnected ? 3 : 0,
        batteryPct: 100,
        certifiedAlarmTriggered: false,
        wifiRssi: -55,
      };
      return [...prev, newRoom];
    });
    setSelectedRoomId(input.id);
  };

  const handleDeleteRoom = async (roomId: string) => {
    await deleteRoomRecord(roomId);
    setRooms((prev) => {
      const next = prev.filter((r) => r.id !== roomId);
      if (selectedRoomId === roomId) {
        setSelectedRoomId(next[0]?.id || '');
      }
      return next;
    });
  };

  const handleSeedSamples = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await seedSampleRooms(user.uid, INITIAL_ROOMS);
      const reloaded = await fetchUserRooms(user.uid);
      setRooms(reloaded);
      if (reloaded.length > 0) setSelectedRoomId(reloaded[0].id);
    } finally {
      setSeeding(false);
    }
  };

  const handleResetDefaults = () => {
    setDrillMode('normal');
    setHubBatteryPct(100);
    setRooms((prev) =>
      prev.map((r) => ({
        ...r,
        sensorFault: null,
        certifiedAlarmTriggered: false,
        offline: r.connectionMode !== 'simulated' && !r.sensorConnected,
        readings: { ...r.readings, co: 0.3, lel: 0, pm25: 5.2, co2: 640 },
      }))
    );
  };

  const handleToggleMaintenanceTask = async (taskId: string) => {
    if (!user) return;
    const currentlyDone = Boolean(completedTasks[taskId]);
    const dateVal = await toggleMaintenanceLogInDb(user.uid, taskId, currentlyDone);
    setCompletedTasks((prev) => {
      const next = { ...prev };
      if (dateVal === null) {
        delete next[taskId];
      } else {
        next[taskId] = dateVal;
      }
      return next;
    });
  };

  const handleResetMaintenance = async () => {
    if (!user) return;
    await clearAllMaintenanceLogsInDb(user.uid);
    setCompletedTasks({});
  };

  const handleDownloadBundle = () => {
    const bundle = FIRMWARE_FILES.map(
      (f) =>
        `================================================================\nFILE: ${f.filename}\n${f.description}\n================================================================\n\n${f.content}\n`
    ).join('\n\n');
    const blob = new Blob([bundle], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'airsafe-home-config-bundle.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const selectSection = (id: NavSection) => {
    setSection(id);
    setMobileNavOpen(false);
  };

  const openAddRoom = () => {
    setEditingRoom(null);
    setRoomModalOpen(true);
  };

  const openEditRoom = (room: RoomState) => {
    setEditingRoom(room);
    setRoomModalOpen(true);
  };

  // Auth loading state
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="text-sm font-mono text-[#64748B]">Initializing AirSafe Home…</div>
      </div>
    );
  }

  // Unauthenticated gate -> Login Page
  if (!user) {
    return <LoginPage />;
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#0F172A]/35 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-[256px] bg-white border-r border-[#E2E8F0] flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="overflow-y-auto clean-scroll">
          <div className="h-14 px-5 border-b border-[#E2E8F0] flex items-center justify-between">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                selectSection('live');
              }}
              className="text-base font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              AirSafe Home
            </a>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden p-1 text-[#475569] hover:text-[#0F172A]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectSection(item.id)}
                  className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-md text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F0FDFA] text-[#0F766E]'
                      : 'text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      active ? 'text-[#0F766E]' : 'text-[#64748B]'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{item.label}</div>
                    {item.sub && (
                      <div className="text-[11px] text-[#64748B] truncate">{item.sub}</div>
                    )}
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account & Sign Out Footer */}
        <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'User'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full border border-[#CBD5E1] shrink-0 object-cover"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#0F766E] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#0F172A] truncate">
                {user.displayName || 'Operator'}
              </div>
              <div className="text-[11px] text-[#64748B] truncate">{user.email}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>

          <p className="text-[10.5px] text-[#64748B] leading-snug">
            Certified smoke, CO &amp; gas alarms stay independent as primary life-safety devices.
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-14 bg-white border-b border-[#E2E8F0] px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 text-[#475569] hover:text-[#0F172A]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#64748B] whitespace-nowrap shrink-0 hidden sm:inline">
                AirSafe Home
              </span>
              <span className="text-[#CBD5E1] hidden sm:inline">/</span>
              <h1 className="font-semibold text-[#0F172A] truncate">
                {SECTION_TITLE[section]}
              </h1>
            </div>
          </div>

          {section === 'live' ? (
            <button
              type="button"
              onClick={openAddRoom}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#0F766E] text-white hover:bg-[#0D5E58] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Room
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDownloadBundle}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#0F766E] text-white hover:bg-[#0D5E58] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Configs
            </button>
          )}
        </header>

        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 lg:px-8 py-6 space-y-6">
          <SafetyDrillBanner
            drillMode={drillMode}
            sirenMode={sirenMode}
            onClearDrill={() => applyDrillMode('normal')}
          />

          {dataLoading && section === 'live' ? (
            <div className="bg-white border border-[#E2E8F0] rounded-lg p-10 text-center text-xs font-mono text-[#64748B]">
              Loading rooms &amp; sensor nodes…
            </div>
          ) : (
            <>
              {section === 'live' && (
                <OverviewAndLiveView
                  rooms={rooms}
                  selectedRoomId={selectedRoomId}
                  onSelectRoom={setSelectedRoomId}
                  onUpdateThreshold={handleUpdateThreshold}
                  drillMode={drillMode}
                  onSetDrillMode={applyDrillMode}
                  isSimRunning={isSimRunning}
                  onToggleSim={() => setIsSimRunning((s) => !s)}
                  relayFrozen={relayFrozen}
                  sirenMode={sirenMode}
                  hrvSpeedPct={hrvSpeedPct}
                  hubOnBattery={hubOnBattery}
                  hubBatteryPct={hubBatteryPct}
                  onNavigate={selectSection}
                  onResetDefaults={handleResetDefaults}
                  onAddRoom={openAddRoom}
                  onEditRoom={openEditRoom}
                  onSeedSamples={handleSeedSamples}
                  seeding={seeding}
                />
              )}

              {section === 'architecture' && <ArchitectureView relayFrozen={relayFrozen} />}
              {section === 'bom' && <BomView />}
              {section === 'wiring' && <WiringView />}
              {section === 'firmware' && <FirmwareView />}
              {section === 'alerts' && <AlertsDashboardView />}
              {section === 'maintenance' && (
                <MaintenanceView
                  completedTasks={completedTasks}
                  onToggleTask={handleToggleMaintenanceTask}
                  onResetTasks={handleResetMaintenance}
                />
              )}
            </>
          )}
        </main>
      </div>

      <AddRoomSensorModal
        open={roomModalOpen}
        editingRoom={editingRoom}
        existingCount={rooms.length}
        onClose={() => setRoomModalOpen(false)}
        onSave={handleSaveRoom}
        onDelete={handleDeleteRoom}
      />
    </div>
  );
}
