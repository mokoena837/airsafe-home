# AirSafe Home

**A complete whole-home air safety, gas/CO monitoring, and balanced HRV ventilation engineering suite & interactive console.**

AirSafe Home combines a live multi-room telemetry and safety-drill dashboard with all six engineering deliverables needed to build, wire, secure, deploy, and maintain an offline-first whole-home air quality and life-safety system built around **ESP32-S3 room nodes**, **local Home Assistant + Mosquitto MQTT (TLS 1.3)**, **hardwired relay-freeze interlocks**, and **battery backup**.

---

## Table of Contents

- [Core Features](#core-features)
- [Reliability & Safety Guarantees](#reliability--safety-guarantees)
- [Screenshots](#screenshots)
  - [1. Operator Sign-In](#1-operator-sign-in)
  - [2. Live Console & History](#2-live-console--history)
  - [3. System Architecture Diagram](#3-system-architecture-diagram)
  - [4. Parts List & Cost Estimator (BOM)](#4-parts-list--cost-estimator-bom)
  - [5. Wiring Diagrams & Pin Tables](#5-wiring-diagrams--pin-tables)
  - [6. Firmware & Hub Configuration](#6-firmware--hub-configuration)
  - [7. Dashboard & Alert Setup](#7-dashboard--alert-setup)
  - [8. Calibration, Testing & Maintenance](#8-calibration-testing--maintenance)
- [Connecting Rooms & Sensors](#connecting-rooms--sensors)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Security & Firestore Rules](#security--firestore-rules)
- [Important Safety Disclaimer](#important-safety-disclaimer)
- [License](#license)

---

## Core Features

- **Per-Room Multi-Sensor Monitoring (ESP32-S3):** Tracks CO₂ (Sensirion SCD41), PM2.5/PM10 & VOC/NOx index (Sensirion SEN55), precision temperature & humidity (SHT45), carbon monoxide (Winsen ZE07-CO), and combustible gas % LEL (Figaro TGS2611 + ADS1115).
- **Offline-First Local Hub:** Designed for Home Assistant OS and Mosquitto MQTT on an isolated IoT VLAN (`VLAN 30`) with zero cloud or internet requirement for alerts, rules, or history storage.
- **Automated Balanced Ventilation:** Controls an EC-motor Heat Recovery Ventilator (HRV), 24 V motorized zone dampers, and exhaust fans using **adjustable per-room ON thresholds and hysteresis dead-bands** to prevent rapid cycling.
- **Interactive Fault & Safety Drill Console:** Test `Normal`, `Elevated CO₂`, `High CO`, `Gas Leak`, `Smoke`, `Sensor Fault`, `Node Offline`, and `Power Cut` scenarios directly from the dashboard and watch the interlock freeze outputs in real time.
- **Authenticated Multi-Room Workspace:** Google Sign-In via Firebase Auth with owner-scoped Firestore persistence for rooms, sensor connection configs, thresholds, and maintenance completion logs.
- **Add Rooms & Connect Sensors:** Create custom rooms, pick certified alarm types, and connect via **Local MQTT WebSocket (`wss://`)**, **USB Web Serial**, or **Simulated mode**, complete with an auto-generated **ESPHome YAML provisioning snippet**.
- **Complete Exportable Deliverables:** Download CSV bills of materials, CSV maintenance logs, single config files, or the entire firmware and hub configuration bundle.

---

## Reliability & Safety Guarantees

- **Certified Alarms Stay Primary:** UL/EN-certified smoke (`EN 14604` / `UL 217`), CO (`EN 50291` / `UL 2034`), and combustible gas (`EN 50194` / `UL 1484`) alarms operate completely independently of Wi-Fi, ESP32 nodes, and Home Assistant.
- **Hardwired Gas & Smoke Relay Freeze:** On suspected gas leak or smoke, local sirens sound (`Temporal-3`), occupants are instructed to evacuate, and **no fans, motorized vents, dampers, or relays are switched**—both in firmware and via a hardwired normally-closed (NC) 24 V coil-cutout safety loop.
- **High CO Evacuation:** On elevated carbon monoxide (`≥ 50 ppm`), sirens switch to `Temporal-4` cadence and critical push notifications instruct occupants to evacuate immediately.
- **No Chemical or Gas Injection:** Fresh filtered outdoor air only—the system never releases oxygen, ozone, or neutralizing chemicals.
- **Fault, Offline & Outage Detection:** Hardware watchdogs, I²C CRC & range validation, MQTT Last-Will (LWT) offline detection, and NUT USB UPS monitoring (`1000 VA` pure sine-wave UPS + `12 V 7 Ah` SLA siren backup).
- **Defense-in-Depth Security:** Mutual TLS 1.3 MQTT, per-device topic ACLs, ESP-IDF Secure Boot v2, Flash Encryption, ECDSA-signed OTA updates, and zero-egress IoT VLAN firewall rules.
- **Licensed Trade Requirement:** All mains AC electrical work, hardwired alarm interconnects, and HRV ductwork installation must be completed by qualified, licensed professionals.

---

## Screenshots

### 1. Operator Sign-In
Clean operator authentication gate powered by Google Sign-In (Firebase Auth) so each user's rooms, connected sensors, thresholds, and maintenance logs remain private.

![AirSafe Home Login Page](docs/screenshots/01-login.png)

### 2. Live Console & History
Real-time multi-room monitoring console with interactive safety drill controls, safety-freeze interlock status, HRV airflow/UPS readouts, interactive 4-hour SVG history charts (`CO₂`, `VOC`, `PM2.5`, `CO`, `Gas`, `Temp`, `RH`) showing hysteresis bands, adjustable per-room threshold sliders, and the **+ Add Room** action.

![AirSafe Home Live Console and History](docs/screenshots/02-live-console.png)

### 3. System Architecture Diagram
Interactive blueprint mapping certified life-safety alarms, ESP32-S3 room nodes, isolated IoT VLAN 30, Home Assistant OS + Mosquitto TLS broker, UPS backup, hardwired NC safety-freeze interlock loop, HRV/dampers/fans, and battery-backed sirens. Click any block to inspect protocols, power domains, security hardening, and fail-safe behavior.

![AirSafe Home System Architecture Diagram](docs/screenshots/03-architecture.png)

### 4. Parts List & Cost Estimator (BOM)
Dynamic Bill of Materials with room-count scaling (2–12 rooms), currency switcher (`USD` / `EUR` / `GBP`), category filtering, toggleable optional upgrades (HRV, exhaust fans, per-node LiFePO₄ UPS), part specifications, supplier hints, and one-click **CSV Export**.

![AirSafe Home Parts List and Cost Estimator](docs/screenshots/04-bom-costs.png)

### 5. Wiring Diagrams & Pin Tables
Three switchable engineering schematics (**Room Node**, **Actuator & Interlock**, and **Hub & Power**) paired with complete GPIO pin allocation tables covering bus types, voltage levels, pull-up/down resistors, and electrical protection notes.

![AirSafe Home Wiring Diagrams and Pin Tables](docs/screenshots/05-wiring-pinouts.png)

### 6. Firmware & Hub Configuration
Built-in viewer and exporter for all production configuration files:
- `esp32_room_node.yaml` (ESPHome production config with SCD41, SEN55, SHT45, ZE07-CO, TGS2611, TLS MQTT, signed OTA)
- `main_esp_idf.cpp` (Alternative ESP-IDF v5.x C++ reference with FreeRTOS watchdog & CRC checks)
- `mosquitto.conf` (Local TLS 1.3 MQTT broker + per-node ACL rules)
- `configuration.yaml` (Home Assistant sensors, thresholds, hysteresis, NUT UPS, recorder retention)
- `automations.yaml` (Gas/smoke relay-freeze interlock, high CO evacuation, hysteresis ventilation, fault/offline/power-cut alerts)
- `lovelace_dashboard.yaml` (Home Assistant Lovelace dashboard cards)
- `security_provisioning.sh` (Offline Root CA, client certs, ECDSA signing keys, VLAN rules)

![AirSafe Home Firmware and Hub Configuration](docs/screenshots/06-firmware-hub.png)

### 7. Dashboard & Alert Setup
Complete event escalation matrix detailing siren cadence standards (`Temporal-3` for gas/smoke, `Temporal-4` for CO), relay interlock behavior, offline-first phone notifications (Home Assistant Companion + local `ntfy`), quiet-hours DND bypass rules, and ready-to-paste Lovelace YAML.

![AirSafe Home Dashboard and Alert Setup](docs/screenshots/07-alerts-dashboard.png)

### 8. Calibration, Testing & Maintenance
Interactive inspection checklist filtered by cadence (`Weekly`, `Monthly`, `Quarterly`, `Annual`, `End-of-Life`) with persistent completion tracking, expandable step-by-step procedures and acceptance criteria (including CO₂ 420 ppm forced outdoor recalibration and CO/gas bump testing), and **CSV log export**.

![AirSafe Home Calibration, Testing and Maintenance Plan](docs/screenshots/08-maintenance-plan.png)

---

## Connecting Rooms & Sensors

After signing in, click **+ Add Room** on the **Live Console** (or **Manage** on any room row) to:
1. Configure room name, floor level (`Ground`, `Upper`, `Service`, `Basement`, `Attic`), ESP32 node ID, certified primary alarm label, combustible gas sensor toggle, and starting CO₂/PM2.5/RH thresholds.
2. Select a connection method:
   - **Local MQTT (WSS):** Enter your broker WebSocket URL (`wss://10.30.0.10:8084/mqtt`) and topic prefix (`airsafe/zone_<room>`) and run a live WebSocket handshake test.
   - **USB Web Serial:** Pair directly to a USB-connected ESP32-S3 board in supported desktop browsers (Chrome/Edge).
   - **Simulated Node:** Run a virtual room node immediately to validate charts, hysteresis, and safety drills before hardware installation.
3. Copy the auto-generated **ESPHome YAML snippet** tailored directly to that room's node ID and MQTT topics.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **Visualization:** Custom crisp inline SVG telemetry charts, architecture blueprints, and multi-sheet wiring schematics
- **Authentication & Persistence:** Firebase Authentication (Google Sign-In) & Cloud Firestore (Enterprise) with owner-scoped security rules
- **Hardware & Hub Stack (Deliverables):** ESP32-S3, ESPHome / ESP-IDF v5, Sensirion SCD41 / SEN55 / SHT45, Winsen ZE07-CO, Figaro TGS2611 + ADS1115, Home Assistant OS, Mosquitto MQTT (mTLS 1.3), NUT UPS

---

## Project Structure

```text
├── docs/
│   └── screenshots/              # README screenshots (emails blurred)
├── src/
│   ├── assets/images/            # Architectural HRV & ESP32 hardware visuals
│   ├── components/
│   │   ├── AddRoomSensorModal.tsx
│   │   ├── AlertsDashboardView.tsx
│   │   ├── ArchitectureView.tsx
│   │   ├── BomView.tsx
│   │   ├── ErrorBoundary.tsx
│   │   ├── FirmwareView.tsx
│   │   ├── LoginPage.tsx
│   │   ├── MaintenanceView.tsx
│   │   ├── OverviewAndLiveView.tsx
│   │   ├── SafetyDrillBanner.tsx
│   │   └── WiringView.tsx
│   ├── data/
│   │   ├── firmwareFiles.ts      # Complete YAML, C++, Mosquitto & shell configs
│   │   └── systemData.ts         # Rooms, BOM, architecture, pinouts, alerts, maintenance
│   ├── lib/
│   │   ├── firebase.ts           # Firebase SDK initialization
│   │   ├── firestoreError.ts     # Structured Firestore error reporting
│   │   └── roomService.ts        # Validated Firestore CRUD operations
│   ├── types/
│   │   └── system.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── firebase-blueprint.json       # Firestore schema blueprint
├── firestore.rules               # Hardened owner-scoped Firestore rules
├── security_spec.md              # Data invariants & adversarial test payloads
├── eslint.config.js              # Security rules ESLint configuration
├── index.html
├── package.json
└── vite.config.ts
```

---

## Getting Started

### Prerequisites
- Node.js 20+ and npm
- A Firebase project with **Google Sign-In** and **Cloud Firestore** enabled

### Local Development

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (copy .env.example if needed)
cp .env.example .env

# 3. Ensure firebase-applet-config.json points to your Firebase project

# 4. Run development server (port 3000)
npm run dev
```

### Build & Lint

```bash
# Type-check
npm run lint

# Lint Firestore security rules
npx eslint firestore.rules

# Production build
npm run build
```

---

## Security & Firestore Rules

This repository includes hardened Firestore security rules (`firestore.rules`) validated with `@firebase/eslint-plugin-security-rules`:
- Default-deny catch-all at root.
- Private `/users/{userId}` isolation (no cross-user reads or list queries).
- Owner-scoped `/rooms/{roomId}` and `/maintenanceLogs/{logId}` requiring `request.auth.token.email_verified == true` for writes.
- Strict schema validation (`hasAll`, `hasOnly`, type/length/range checks, immutable IDs & owner fields, and `request.time` server timestamps).

> **Note:** Always review and adjust security rules to match your specific deployment requirements before sharing an instance broadly.

---

## Important Safety Disclaimer

This project is an **engineering reference design, configuration suite, and monitoring console**. It is **not** a certified life-safety product.
- Always keep UL/EN-certified smoke, carbon monoxide, and combustible gas alarms installed and maintained independently as your primary life-safety devices.
- Never switch electrical fans, dampers, relays, or light switches during a suspected combustible gas leak or smoke event.
- Mains voltage wiring, hardwired alarm interconnects, gas-appliance zones, and HRV ductwork must be installed and commissioned by qualified, licensed professionals in accordance with local building and electrical codes.

---

## License

Apache-2.0 — see `SPDX-License-Identifier` headers in source files.
