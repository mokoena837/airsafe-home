import { FirmwareFile } from '../types/system';

export const FIRMWARE_FILES: FirmwareFile[] = [
  {
    id: 'esphome-node',
    filename: 'esp32_room_node.yaml',
    label: 'ESPHome Room Node',
    language: 'yaml',
    description:
      'Complete ESP32-S3 room node configuration measuring CO₂ (SCD41), PM2.5/VOC/NOx (SEN55), precision T/RH (SHT45), CO (ZE07-CO), combustible gas (TGS2611 + ADS1115), mains loss, hardware watchdog, TLS MQTT, and signed OTA.',
    content: `# AirSafe Home — ESP32-S3 Room Sensor Node (ESPHome)
# Safety notice: Secondary telemetry node only. Certified UL/EN smoke, CO & gas
# alarms MUST remain independent primary life-safety devices.
substitutions:
  node_name: airsafe-node-02
  room_id: zone_kitchen
  friendly_name: "Kitchen Air Node"
  broker_ip: "10.30.0.10"

esphome:
  name: \${node_name}
  friendly_name: \${friendly_name}
  on_boot:
    priority: 600
    then:
      - lambda: |-
          // Start warm-up timer for TGS2611 gas heater & electrochemical CO cell
          id(sensor_warmup_ok) = false;
  areas: []

esp32:
  board: esp32-s3-devkitc-1
  framework:
    type: esp-idf
    sdkconfig_options:
      CONFIG_SECURE_SIGNED_APPS_NO_SECURE_BOOT: "n"
      CONFIG_SECURE_BOOT: "y"
      CONFIG_SECURE_BOOT_V2_ENABLED: "y"
      CONFIG_SECURE_FLASH_ENC_ENABLED: "y"
      CONFIG_BOOTLOADER_APP_ROLLBACK_ENABLE: "y"
      CONFIG_ESP_TASK_WDT_TIMEOUT_S: "15"

wifi:
  ssid: !secret iot_vlan_ssid
  password: !secret iot_vlan_password
  manual_ip:
    static_ip: 10.30.0.22
    gateway: 10.30.0.1
    subnet: 255.255.255.0
    dns1: 10.30.0.10
  power_save_mode: NONE
  # No fallback captive portal on production safety nodes

time:
  - platform: sntp
    id: local_ntp
    servers:
      - 10.30.0.10   # Local Hub NTP (works offline without internet)

logger:
  level: WARN
  baud_rate: 0       # Disable USB serial log leakage in deployed unit

# Disable unencrypted native API when using mutual-TLS MQTT exclusively
mqtt:
  broker: \${broker_ip}
  port: 8883
  username: !secret mqtt_node02_user
  password: !secret mqtt_node02_pass
  certificate_authority: !secret local_ca_pem
  client_certificate: !secret node02_client_cert_pem
  client_certificate_key: !secret node02_client_key_pem
  topic_prefix: airsafe/\${room_id}
  keepalive: 30s
  birth_message:
    topic: airsafe/\${room_id}/availability
    payload: online
    retain: true
  will_message:
    topic: airsafe/\${room_id}/availability
    payload: offline
    retain: true
  discovery: false   # Explicit HA MQTT YAML config prevents rogue auto-entities

ota:
  - platform: esphome
    password: !secret ota_node02_password
    # Combine with ESP-IDF Secure Boot v2 ECDSA-signed app images

globals:
  - id: sensor_warmup_ok
    type: bool
    restore_value: false
    initial_value: 'false'
  - id: fault_counter
    type: int
    restore_value: false
    initial_value: '0'

interval:
  - interval: 180s
    then:
      - lambda: |-
          // Require 3 min stabilization after power-up before trusting gas ADC
          id(sensor_warmup_ok) = true;

i2c:
  sda: GPIO8
  scl: GPIO9
  frequency: 100kHz
  scan: false
  id: bus_a

uart:
  id: uart_co
  tx_pin: GPIO17
  rx_pin: GPIO18
  baud_rate: 9600

ads1115:
  - address: 0x48
    i2c_id: bus_a

sensor:
  - platform: scd4x
    id: co2_sensor
    address: 0x62
    update_interval: 10s
    automatic_self_calibration: false  # Use scheduled outdoor 420 ppm FRC
    co2:
      name: "CO2"
      id: room_co2
      accuracy_decimals: 0
      filters:
        - filter_out: nan
        - clamp: { min_value: 350, max_value: 10000 }
      state_topic: airsafe/\${room_id}/co2
      on_value_range:
        above: 4900
        then:
          - lambda: 'id(fault_counter)++;'
    temperature:
      id: scd41_temp_unused
      internal: true
    humidity:
      id: scd41_rh_unused
      internal: true

  - platform: sen5x
    id: sen55_sensor
    address: 0x69
    update_interval: 10s
    pm_2_5:
      name: "PM2.5"
      id: room_pm25
      state_topic: airsafe/\${room_id}/pm25
    pm_10_0:
      name: "PM10"
      id: room_pm10
      state_topic: airsafe/\${room_id}/pm10
    voc:
      name: "VOC Index"
      id: room_voc
      state_topic: airsafe/\${room_id}/voc
    nox:
      name: "NOx Index"
      id: room_nox
      state_topic: airsafe/\${room_id}/nox

  - platform: sht4x
    id: ref_sht45
    address: 0x44
    update_interval: 10s
    precision: High
    temperature:
      name: "Temperature"
      id: room_temp
      state_topic: airsafe/\${room_id}/temp
    humidity:
      name: "Humidity"
      id: room_rh
      state_topic: airsafe/\${room_id}/rh

  # Winsen ZE07-CO analog backup cross-check (0.4 V = 0 ppm, 2.0 V = 500 ppm)
  - platform: adc
    pin: GPIO4
    name: "CO"
    id: room_co
    attenuation: 11db
    update_interval: 5s
    unit_of_measurement: "ppm"
    state_topic: airsafe/\${room_id}/co
    filters:
      - lambda: |-
          if (x < 0.25f) {
            id(fault_counter)++;   // Open wire / dead CO cell detected
            return NAN;
          }
          return fmax(0.0f, (x - 0.4f) * (500.0f / 1.6f));

  # Figaro TGS2611 combustible gas sensor (% LEL approximation via ADS1115)
  - platform: ads1115
    multiplexer: 'A0_GND'
    gain: 4.096
    name: "Combustible Gas LEL"
    id: room_gas_lel
    update_interval: 5s
    unit_of_measurement: "% LEL"
    state_topic: airsafe/\${room_id}/lel
    filters:
      - lambda: |-
          if (!id(sensor_warmup_ok)) return NAN;
          if (x < 0.08f || x > 3.9f) {
            id(fault_counter)++;   // Short or open heater circuit
            return NAN;
          }
          // Calibrated curve placeholder — verify with certified CH4 bump gas
          float ratio = fmax(0.0f, (x - 0.42f) / 1.85f);
          return fmin(100.0f, ratio * 20.0f);

  - platform: adc
    pin: GPIO5
    name: "Backup Battery Voltage"
    id: batt_v
    attenuation: 11db
    update_interval: 30s
    filters:
      - multiply: 2.0
    state_topic: airsafe/\${room_id}/battery_v

  - platform: wifi_signal
    name: "WiFi RSSI"
    update_interval: 60s
    state_topic: airsafe/\${room_id}/rssi

binary_sensor:
  - platform: gpio
    pin:
      number: GPIO10
      mode: { input: true, pullup: true }
    name: "Mains Power Loss"
    device_class: power
    state_topic: airsafe/\${room_id}/mains_loss

  - platform: template
    name: "Sensor Fault Active"
    device_class: problem
    state_topic: airsafe/\${room_id}/sensor_fault
    lambda: |-
      return (id(fault_counter) >= 3) ||
             isnan(id(room_co2).state) ||
             isnan(id(room_temp).state) ||
             (id(sensor_warmup_ok) && isnan(id(room_gas_lel).state));

  - platform: gpio
    pin:
      number: GPIO13
      inverted: true
      mode: { input: true, pullup: true }
    name: "Local Test Button"
    on_press:
      - output.turn_on: fault_led
      - delay: 500ms
      - output.turn_off: fault_led

output:
  - platform: ledc
    pin: GPIO11
    id: local_buzzer
  - platform: gpio
    pin: GPIO12
    id: fault_led

# Explicit button to trigger outdoor 420 ppm SCD41 recalibration
button:
  - platform: template
    name: "Force CO2 Calibration 420ppm"
    on_press:
      - scd4x.perform_forced_calibration:
          value: 420
          id: co2_sensor
`,
  },
  {
    id: 'esp-idf-cpp',
    filename: 'main_esp_idf.cpp',
    label: 'ESP-IDF C++ Reference',
    language: 'cpp',
    description:
      'Alternative bare-metal ESP-IDF v5.x C++ firmware entry point demonstrating FreeRTOS watchdog monitoring, sensor checksum validation, mTLS MQTT publishing, and signed OTA verification.',
    content: `// AirSafe Home — Alternative ESP-IDF v5.x C++ Firmware (ESP32-S3)
// Enables hardware task watchdog, strict CRC verification, mTLS MQTT, and signed OTA.

#include <cmath>
#include <cstdio>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "esp_log.h"
#include "esp_task_wdt.h"
#include "esp_ota_ops.h"
#include "esp_https_ota.h"
#include "mqtt_client.h"

static const char *TAG = "AIRSAFE_NODE";
static const char *ROOM_ID = "zone_kitchen";
static esp_mqtt_client_handle_t s_mqtt = nullptr;

// Embedded PEM certificates from encrypted NVS / flash partition
extern const uint8_t local_ca_pem_start[] asm("_binary_local_ca_pem_start");
extern const uint8_t client_crt_start[]   asm("_binary_node02_crt_start");
extern const uint8_t client_key_start[]   asm("_binary_node02_key_start");

struct TelemetryFrame {
    float co2_ppm;
    float pm25_ugm3;
    float voc_index;
    float co_ppm;
    float gas_lel_pct;
    float temp_c;
    float rh_pct;
    bool  mains_ok;
    bool  fault_flag;
    uint8_t consecutive_crc_errors;
};

static bool validate_range(float v, float lo, float hi) {
    return std::isfinite(v) && v >= lo && v <= hi;
}

static bool validate_ze07_checksum(const uint8_t frame[9]) {
    // Winsen ZE07-CO frame checksum: (~sum(bytes 1..7)) + 1
    uint8_t sum = 0;
    for (int i = 1; i <= 7; ++i) sum += frame[i];
    return (static_cast<uint8_t>((~sum) + 1) == frame[8]);
}

static void publish_telemetry(const TelemetryFrame &t) {
    if (!s_mqtt) return;
    char topic[64];
    char payload[256];
    std::snprintf(topic, sizeof(topic), "airsafe/%s/telemetry", ROOM_ID);
    std::snprintf(
        payload, sizeof(payload),
        "{\\"co2\\":%.0f,\\"pm25\\":%.1f,\\"voc\\":%.0f,\\"co\\":%.1f,"
        "\\"lel\\":%.1f,\\"temp\\":%.2f,\\"rh\\":%.1f,\\"mains_ok\\":%s,\\"fault\\":%s}",
        t.co2_ppm, t.pm25_ugm3, t.voc_index, t.co_ppm,
        t.gas_lel_pct, t.temp_c, t.rh_pct,
        t.mains_ok ? "true" : "false",
        t.fault_flag ? "true" : "false"
    );
    esp_mqtt_client_publish(s_mqtt, topic, payload, 0, 1, 0);
}

static void sensor_poll_task(void *arg) {
    esp_task_wdt_add(nullptr);
    TelemetryFrame frame{};

    while (true) {
        // Read I2C (SCD41, SEN55, SHT45, ADS1115) & UART1 (ZE07-CO)
        // [Driver calls omitted for brevity — check Sensirion CRC-8 polynomial 0x31]
        uint8_t dummy_ze07[9] = {0xFF, 0x04, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0xF9};
        bool co_crc_ok = validate_ze07_checksum(dummy_ze07);
        bool all_valid = co_crc_ok &&
                         validate_range(frame.co2_ppm, 350.0f, 10000.0f) &&
                         validate_range(frame.temp_c, -10.0f, 65.0f) &&
                         validate_range(frame.rh_pct, 0.0f, 100.0f);

        if (!all_valid) {
            if (frame.consecutive_crc_errors < 255) frame.consecutive_crc_errors++;
        } else {
            frame.consecutive_crc_errors = 0;
        }
        frame.fault_flag = (frame.consecutive_crc_errors >= 3);

        publish_telemetry(frame);
        esp_task_wdt_reset();
        vTaskDelay(pdMS_TO_TICKS(10000));
    }
}

static esp_mqtt_client_handle_t init_mtls_mqtt() {
    esp_mqtt_client_config_t cfg = {};
    cfg.broker.address.uri = "mqtts://10.30.0.10:8883";
    cfg.broker.verification.certificate = reinterpret_cast<const char *>(local_ca_pem_start);
    cfg.credentials.authentication.certificate = reinterpret_cast<const char *>(client_crt_start);
    cfg.credentials.authentication.key = reinterpret_cast<const char *>(client_key_start);
    cfg.session.keepalive = 30;
    cfg.session.last_will.topic = "airsafe/zone_kitchen/availability";
    cfg.session.last_will.msg = "offline";
    cfg.session.last_will.qos = 1;
    cfg.session.last_will.retain = 1;

    esp_mqtt_client_handle_t client = esp_mqtt_client_init(&cfg);
    esp_mqtt_client_start(client);
    return client;
}

extern "C" void app_main(void) {
    // Confirm signed OTA image booted cleanly to cancel automatic rollback
    const esp_partition_t *running = esp_ota_get_running_partition();
    esp_ota_img_states_t ota_state;
    if (esp_ota_get_state_partition(running, &ota_state) == ESP_OK) {
        if (ota_state == ESP_OTA_IMG_PENDING_VERIFY) {
            esp_ota_mark_app_valid_cancel_rollback();
            ESP_LOGI(TAG, "Signed OTA image verified and marked valid");
        }
    }

    s_mqtt = init_mtls_mqtt();
    xTaskCreatePinnedToCore(sensor_poll_task, "sensor_poll", 4096, nullptr, 5, nullptr, 1);
}
`,
  },
  {
    id: 'mosquitto-conf',
    filename: 'mosquitto.conf',
    label: 'Mosquitto TLS + ACL',
    language: 'conf',
    description:
      'Local-only Mosquitto MQTT broker configuration enforcing TLS 1.3, mutual client certificates, disabled anonymous access, and strict per-device topic ACLs.',
    content: `# /etc/mosquitto/mosquitto.conf — AirSafe Home Local Broker
# Works 100% offline inside IoT VLAN 30 (no external bridge or cloud)

per_listener_settings true
persistence true
persistence_location /var/lib/mosquitto/
log_dest file /var/log/mosquitto/mosquitto.log
log_type error
log_type warning

# Deny unencrypted port 1883 entirely
listener 8883 10.30.0.10
protocol mqtt
tls_version tlsv1.3

# Local private CA and server certificate (SAN: IP:10.30.0.10)
cafile /etc/mosquitto/certs/local-ca.crt
certfile /etc/mosquitto/certs/broker.crt
keyfile /etc/mosquitto/certs/broker.key

# Mutual TLS — node MUST present valid client cert signed by local CA
require_certificate true
use_identity_as_username true

# Also enforce hashed password file & strict ACLs
allow_anonymous false
password_file /etc/mosquitto/passwd
acl_file /etc/mosquitto/acl.conf

# Keep queue bounded so stale commands never replay after outage
max_queued_messages 200
message_size_limit 4096

# ------------------------------------------------------------------
# /etc/mosquitto/acl.conf — Least-Privilege Per-Node Access Control
# ------------------------------------------------------------------
# Home Assistant Hub — read all telemetry, publish actuator commands
user ha-hub
topic read  airsafe/#
topic write airsafe/actuator/cmd/#
topic write airsafe/siren/cmd/#

# Room sensor nodes — publish ONLY to their own zone topic
user esp32-node-01
topic write airsafe/zone_living/#

user esp32-node-02
topic write airsafe/zone_kitchen/#

user esp32-node-03
topic write airsafe/zone_bedroom/#

user esp32-node-04
topic write airsafe/zone_office/#

user esp32-node-05
topic write airsafe/zone_utility/#

user esp32-node-06
topic write airsafe/zone_garage/#

# Actuator & interlock controller — reads cmd, reports hardware interlock state
user esp32-actuator-01
topic read  airsafe/actuator/cmd/#
topic read  airsafe/siren/cmd/#
topic write airsafe/actuator/state/#
`,
  },
  {
    id: 'ha-config',
    filename: 'configuration.yaml',
    label: 'Home Assistant Core',
    language: 'yaml',
    description:
      'Home Assistant configuration defining persistent safety latches, adjustable room CO₂/PM2.5/RH/VOC thresholds & hysteresis sliders, MQTT entities, and offline recorder retention.',
    content: `# /config/configuration.yaml — AirSafe Home Hub
homeassistant:
  name: AirSafe Home
  internal_url: "https://10.10.0.10:8123"
  unit_system: metric

recorder:
  db_url: sqlite:////config/home-assistant_v2.db
  purge_keep_days: 365
  commit_interval: 15
  include:
    entity_globs:
      - sensor.*_co2
      - sensor.*_pm25
      - sensor.*_voc
      - sensor.*_co
      - sensor.*_gas_lel
      - sensor.*_temp
      - sensor.*_rh
      - binary_sensor.*_fault
      - binary_sensor.safety_*
      - sensor.ups_*

# Persistent safety latches — survive Home Assistant restarts
input_boolean:
  safety_gas_leak_latch:
    name: "Safety Lockout: Combustible Gas Leak"
    icon: mdi:gas-cylinder
  safety_smoke_latch:
    name: "Safety Lockout: Smoke Detected"
    icon: mdi:smoke-detector-alert
  safety_high_co_latch:
    name: "Safety Lockout: High CO Evacuation"
    icon: mdi:molecule-co

# Adjustable thresholds & hysteresis per room (prevents rapid relay switching)
input_number:
  living_co2_on:
    name: "Living CO2 Start (ppm)"
    min: 650
    max: 1400
    step: 25
    initial: 900
    unit_of_measurement: ppm
  living_co2_hyst:
    name: "Living CO2 Hysteresis (ppm)"
    min: 50
    max: 350
    step: 25
    initial: 150
    unit_of_measurement: ppm
  kitchen_co2_on:
    name: "Kitchen CO2 Start (ppm)"
    min: 650
    max: 1400
    step: 25
    initial: 950
    unit_of_measurement: ppm
  kitchen_rh_on:
    name: "Kitchen RH Start (%)"
    min: 45
    max: 80
    step: 1
    initial: 65
    unit_of_measurement: "%"
  kitchen_rh_hyst:
    name: "Kitchen RH Hysteresis (%)"
    min: 3
    max: 15
    step: 1
    initial: 8
    unit_of_measurement: "%"

# Local NUT UPS monitoring (USB HID)
sensor:
  - platform: nut
    host: 127.0.0.1
    port: 3493
    alias: main_ups
    resources:
      - ups.status
      - battery.charge
      - battery.runtime
      - input.voltage

# Explicit MQTT sensors & safety interlock feedback
mqtt:
  binary_sensor:
    - name: "Safety Loop Hardware Interlock"
      unique_id: safety_hw_interlock
      state_topic: "airsafe/actuator/state/interlock_open"
      payload_on: "true"
      payload_off: "false"
      device_class: safety

    - name: "Kitchen Node Offline"
      unique_id: kitchen_node_availability
      state_topic: "airsafe/zone_kitchen/availability"
      payload_on: "offline"
      payload_off: "online"
      device_class: problem

    - name: "Kitchen Sensor Fault"
      unique_id: kitchen_sensor_fault
      state_topic: "airsafe/zone_kitchen/sensor_fault"
      payload_on: "ON"
      payload_off: "OFF"
      device_class: problem

  sensor:
    - name: "Kitchen CO2"
      state_topic: "airsafe/zone_kitchen/co2"
      unit_of_measurement: "ppm"
      device_class: carbon_dioxide
      state_class: measurement
    - name: "Kitchen CO"
      state_topic: "airsafe/zone_kitchen/co"
      unit_of_measurement: "ppm"
      device_class: carbon_monoxide
      state_class: measurement
    - name: "Kitchen Gas LEL"
      state_topic: "airsafe/zone_kitchen/lel"
      unit_of_measurement: "% LEL"
      state_class: measurement
    - name: "Kitchen PM2.5"
      state_topic: "airsafe/zone_kitchen/pm25"
      unit_of_measurement: "µg/m³"
      device_class: pm25
      state_class: measurement
    - name: "Kitchen VOC Index"
      state_topic: "airsafe/zone_kitchen/voc"
      unit_of_measurement: "idx"
      state_class: measurement
`,
  },
  {
    id: 'ha-automations',
    filename: 'automations.yaml',
    label: 'Safety Automations',
    language: 'yaml',
    description:
      'Mission-critical Home Assistant automations enforcing: (1) NO switching of fans, vents, or relays on gas leak or smoke, (2) immediate evacuation sirens & push alerts for CO/gas/smoke, (3) hysteresis HRV/fan control, and (4) offline/fault/power-cut alerts.',
    content: `# /config/automations.yaml — AirSafe Home Safety & Ventilation Logic

# ----------------------------------------------------------------------------
# 1. CRITICAL: SUSPECTED GAS LEAK OR SMOKE -> EVACUATE & FREEZE ALL RELAYS
#    DO NOT switch fans, motorized vents, dampers, or HVAC relays!
#    (Switching inductive loads risks igniting combustible gas or feeding smoke.)
# ----------------------------------------------------------------------------
- id: airsafe_gas_or_smoke_evac
  alias: "SAFETY: Gas Leak or Smoke — Evacuate & Freeze Relays"
  mode: single
  trigger:
    - platform: numeric_state
      entity_id:
        - sensor.kitchen_gas_lel
        - sensor.utility_gas_lel
        - sensor.garage_gas_lel
      above: 10
    - platform: state
      entity_id: binary_sensor.safety_loop_hardware_interlock
      to: "on"
  action:
    - service: input_boolean.turn_on
      target:
        entity_id: input_boolean.safety_gas_leak_latch
    # Notice: NO mqtt.publish commands sent to fan, HRV, or damper topics.
    # Hardwired NC safety loop physically cuts 24 V coil supply.
    - service: mqtt.publish
      data:
        topic: "airsafe/siren/cmd/mode"
        payload: "EVAC_TEMPORAL_3"
        qos: 1
        retain: true
    - service: notify.mobile_app_primary
      data:
        title: "EVACUATE IMMEDIATELY — Gas Leak or Smoke Detected"
        message: >
          Exit the building immediately via fresh air. Do NOT use light switches,
          fans, or appliances. All automated fan/vent relay commands are FROZEN.
          Call emergency services from outside.
        data:
          priority: high
          ttl: 0
          push:
            interruption-level: critical
            sound:
              name: default
              critical: 1
              volume: 1.0

# ----------------------------------------------------------------------------
# 2. CRITICAL: HIGH CARBON MONOXIDE (CO) -> SOUND ALARM & EVACUATE
# ----------------------------------------------------------------------------
- id: airsafe_high_co_evac
  alias: "SAFETY: High CO — Sound Alarm & Evacuate"
  mode: single
  trigger:
    - platform: numeric_state
      entity_id:
        - sensor.living_co
        - sensor.kitchen_co
        - sensor.bedroom_co
        - sensor.office_co
        - sensor.utility_co
        - sensor.garage_co
      above: 50
      for: "00:00:10"
  action:
    - service: input_boolean.turn_on
      target:
        entity_id: input_boolean.safety_high_co_latch
    - service: mqtt.publish
      data:
        topic: "airsafe/siren/cmd/mode"
        payload: "EVAC_TEMPORAL_4"
        qos: 1
        retain: true
    - service: notify.mobile_app_primary
      data:
        title: "EVACUATE — Dangerous Carbon Monoxide (CO)"
        message: >
          CO exceeded 50 ppm ({{ trigger.to_state.state }} ppm in {{ trigger.to_state.name }}).
          Evacuate everyone including pets to fresh air immediately and call emergency services.
        data:
          push:
            interruption-level: critical

# ----------------------------------------------------------------------------
# 3. NORMAL IAQ VENTILATION WITH HYSTERESIS (Blocked if ANY safety latch active)
# ----------------------------------------------------------------------------
- id: airsafe_living_co2_high
  alias: "Ventilation: Living Room CO2 Boost ON"
  trigger:
    - platform: template
      value_template: >
        {{ states('sensor.living_co2') | float(0) >=
           states('input_number.living_co2_on') | float(900) }}
      for: "00:01:00"
  condition:
    - condition: state
      entity_id: input_boolean.safety_gas_leak_latch
      state: "off"
    - condition: state
      entity_id: input_boolean.safety_smoke_latch
      state: "off"
    - condition: state
      entity_id: input_boolean.safety_high_co_latch
      state: "off"
    - condition: state
      entity_id: binary_sensor.safety_loop_hardware_interlock
      state: "off"
    - condition: state
      entity_id: binary_sensor.living_sensor_fault
      state: "off"
  action:
    - service: mqtt.publish
      data:
        topic: "airsafe/actuator/cmd/living_damper_pct"
        payload: "85"
        qos: 1
    - service: mqtt.publish
      data:
        topic: "airsafe/actuator/cmd/hrv_speed_pct"
        payload: "75"
        qos: 1

- id: airsafe_living_co2_clear
  alias: "Ventilation: Living Room CO2 Boost OFF (with Hysteresis)"
  trigger:
    - platform: template
      value_template: >
        {% set on_val = states('input_number.living_co2_on') | float(900) %}
        {% set hyst = states('input_number.living_co2_hyst') | float(150) %}
        {{ states('sensor.living_co2') | float(9999) <= (on_val - hyst) }}
      for: "00:03:00"   # Minimum dwell prevents rapid cycling
  condition:
    - condition: state
      entity_id: input_boolean.safety_gas_leak_latch
      state: "off"
    - condition: state
      entity_id: input_boolean.safety_smoke_latch
      state: "off"
  action:
    - service: mqtt.publish
      data:
        topic: "airsafe/actuator/cmd/living_damper_pct"
        payload: "35"
        qos: 1

# ----------------------------------------------------------------------------
# 4. RELIABILITY: OFFLINE NODE, SENSOR FAULT & MAINS POWER CUT
# ----------------------------------------------------------------------------
- id: airsafe_node_offline_or_fault
  alias: "Reliability: Node Offline or Sensor Fault"
  trigger:
    - platform: state
      entity_id:
        - binary_sensor.kitchen_node_offline
        - binary_sensor.kitchen_sensor_fault
      to: "on"
      for: "00:01:30"
  action:
    - service: notify.mobile_app_primary
      data:
        title: "AirSafe Trouble: {{ trigger.to_state.name }}"
        message: "Inspect room sensor node power, Wi-Fi VLAN 30, or I2C/CO cell wiring."

- id: airsafe_mains_power_cut
  alias: "Reliability: UPS Switched to Battery (Mains Power Cut)"
  trigger:
    - platform: state
      entity_id: sensor.main_ups_status
      to: "OB"
      for: "00:00:10"
  action:
    - service: notify.mobile_app_primary
      data:
        title: "Mains Power Cut — Hub Running on Battery"
        message: "UPS battery: {{ states('sensor.main_ups_battery_charge') }}%. Est runtime: {{ states('sensor.main_ups_battery_runtime') }} s."
        data:
          push:
            interruption-level: critical
`,
  },
  {
    id: 'lovelace-yaml',
    filename: 'lovelace_dashboard.yaml',
    label: 'Lovelace Dashboard YAML',
    language: 'yaml',
    description:
      'Complete Home Assistant dashboard layout showing safety interlock status, room gauges, threshold/hysteresis controls, and 24-hour multi-room CO₂/PM2.5 history charts.',
    content: `# Home Assistant Lovelace Dashboard: AirSafe Home
title: AirSafe Home
views:
  - title: Air Safety
    path: air-safety
    icon: mdi:shield-home-outline
    sections:
      - type: grid
        cards:
          - type: heading
            heading: Life-Safety & Interlock Status
          - type: entities
            entities:
              - entity: binary_sensor.safety_loop_hardware_interlock
                name: Hardwired NC Interlock (Gas/Smoke)
              - entity: input_boolean.safety_gas_leak_latch
              - entity: input_boolean.safety_high_co_latch
              - entity: sensor.main_ups_status
                name: Hub UPS Power State
              - entity: sensor.main_ups_battery_charge
                name: UPS Battery Level

      - type: grid
        cards:
          - type: heading
            heading: Room Air Quality (24h History)
          - type: history-graph
            title: CO2 Concentration (ppm)
            hours_to_show: 24
            entities:
              - sensor.living_co2
              - sensor.kitchen_co2
              - sensor.bedroom_co2
              - sensor.office_co2
          - type: history-graph
            title: Particulates PM2.5 (µg/m³)
            hours_to_show: 24
            entities:
              - sensor.living_pm25
              - sensor.kitchen_pm25
              - sensor.garage_pm25

      - type: grid
        cards:
          - type: heading
            heading: Thresholds & Hysteresis Controls
          - type: entities
            title: Room Setpoints
            entities:
              - input_number.living_co2_on
              - input_number.living_co2_hyst
              - input_number.kitchen_co2_on
              - input_number.kitchen_rh_on
              - input_number.kitchen_rh_hyst
`,
  },
  {
    id: 'security-script',
    filename: 'security_provisioning.sh',
    label: 'PKI, Signed OTA & VLAN',
    language: 'bash',
    description:
      'Hardening script to create an offline Root CA, issue mutual-TLS client certificates for every ESP32 node, generate an ECDSA Secure Boot v2 signing key, and apply zero-egress IoT VLAN firewall rules.',
    content: `#!/usr/bin/env bash
# AirSafe Home — Local PKI, Signed OTA & Network Isolation Provisioning
set -euo pipefail

PKI_DIR="./airsafe-pki"
mkdir -p "$PKI_DIR"/{ca,broker,nodes,ota-keys}
chmod 700 "$PKI_DIR"

# 1. Create offline air-gapped Root CA (store private key off-hub!)
openssl ecparam -name prime256v1 -genkey -noout -out "$PKI_DIR/ca/local-ca.key"
openssl req -x509 -new -nodes -key "$PKI_DIR/ca/local-ca.key" -sha256 -days 3650 \\
  -subj "/CN=AirSafe-Home-Local-CA" -out "$PKI_DIR/ca/local-ca.crt"

# 2. Issue Mosquitto Broker TLS certificate (IP SAN 10.30.0.10)
openssl ecparam -name prime256v1 -genkey -noout -out "$PKI_DIR/broker/broker.key"
openssl req -new -key "$PKI_DIR/broker/broker.key" \\
  -subj "/CN=10.30.0.10" -out "$PKI_DIR/broker/broker.csr"
cat > "$PKI_DIR/broker/broker.ext" <<'EOF'
subjectAltName=IP:10.30.0.10,DNS:mqtt.airsafe.local
extendedKeyUsage=serverAuth
EOF
openssl x509 -req -in "$PKI_DIR/broker/broker.csr" \\
  -CA "$PKI_DIR/ca/local-ca.crt" -CAkey "$PKI_DIR/ca/local-ca.key" -CAcreateserial \\
  -out "$PKI_DIR/broker/broker.crt" -days 825 -sha256 -extfile "$PKI_DIR/broker/broker.ext"

# 3. Issue per-node client certificates (CN maps to Mosquitto ACL username)
for NODE in esp32-node-01 esp32-node-02 esp32-node-03 esp32-node-04 esp32-node-05 esp32-node-06 esp32-actuator-01 ha-hub; do
  openssl ecparam -name prime256v1 -genkey -noout -out "$PKI_DIR/nodes/$NODE.key"
  openssl req -new -key "$PKI_DIR/nodes/$NODE.key" \\
    -subj "/CN=$NODE" -out "$PKI_DIR/nodes/$NODE.csr"
  openssl x509 -req -in "$PKI_DIR/nodes/$NODE.csr" \\
    -CA "$PKI_DIR/ca/local-ca.crt" -CAkey "$PKI_DIR/ca/local-ca.key" -CAcreateserial \\
    -out "$PKI_DIR/nodes/$NODE.crt" -days 825 -sha256
done

# 4. Generate ESP-IDF Secure Boot v2 ECDSA-P256 firmware signing key
espsecure.py generate_signing_key --version 2 "$PKI_DIR/ota-keys/secure_boot_signing_key.pem"

# 5. nftables rules — VLAN 30 (IoT Sensors): zero WAN access, allow ONLY Hub MQTT+NTP
cat <<'EOF'
# Apply on local router / firewall:
# Allow VLAN 30 -> 10.30.0.10 TCP/8883 (TLS MQTT)
# Allow VLAN 30 -> 10.30.0.10 UDP/123  (Local NTP)
# DROP  VLAN 30 -> WAN (all outbound internet blocked)
# DROP  VLAN 30 -> VLAN 10 (no lateral movement into household LAN)
EOF

echo "Provisioning complete. Move ca/local-ca.key and ota-keys/*.pem to offline encrypted backup."
`,
  },
];
