// -----------------------------------------------------------------------------
// Cloud session + snapshot of the devices.
//
// One HomGar account = homes = hubs = sub-devices (valve timers, probes). A
// single sync reads them all, so Gladys' per-device polls share ONE cloud call
// per refresh interval. Scene events are derived from the difference between
// two syncs — never from an action we received (a scene bound to the event
// would loop through the integration).
// -----------------------------------------------------------------------------

import { HomgarClient } from './homgar/client.js';
import { decodeStatus } from './homgar/decoder.js';
import { buildValveDevice, valveStates, VALVE_TYPE } from './devices/valve.js';
import { buildSensorDevice, sensorStates, SENSOR_TYPE } from './devices/sensor.js';

export const TRIGGERS = {
  WATERING_STARTED: 'watering_started',
  WATERING_STOPPED: 'watering_stopped',
  LOW_BATTERY: 'low_battery',
};

const LOW_BATTERY = 10;
// Gladys' poll ticks drift: a refresh due within the next 30 s runs now.
const POLL_TOLERANCE_MS = 30_000;

const subStatusId = (addr) => `D${String(addr).padStart(2, '0')}`;

export function hasCredentials(config) {
  return Boolean(config.email && config.password);
}

export function createService({
  clientFactory = (credentials) => new HomgarClient(credentials),
} = {}) {
  let client = null;
  let clientKey = '';
  let devices = [];
  let lastSync = 0;
  // What the scene events were last derived from: platformId -> readings.
  let reported = null;

  function clientFor(config) {
    const credentials = {
      email: config.email,
      password: config.password,
      areaCode: config.area_code,
      appType: config.app_type,
    };
    const key = JSON.stringify(credentials);
    if (!client || key !== clientKey) {
      client = clientFactory(credentials);
      clientKey = key;
      reported = null;
    }
    return client;
  }

  async function readCloud(config) {
    const api = clientFor(config);
    const found = [];
    const hubs = [];
    for (const home of await api.listHomes()) {
      for (const hub of await api.listDevices(home.hid)) {
        hubs.push(hub);
      }
    }
    const statuses = hubs.length
      ? await api.getStatuses(
          hubs.map((h) => ({
            mid: h.mid,
            deviceName: h.deviceName ?? '',
            productKey: h.productKey ?? '',
          })),
        )
      : [];
    for (const hub of hubs) {
      const status = statuses.find((s) => String(s.mid) === String(hub.mid));
      const hubRef = {
        mid: hub.mid,
        deviceName: hub.deviceName ?? '',
        productKey: hub.productKey ?? '',
      };
      for (const sub of hub.subDevices ?? []) {
        const entry = (status?.subDeviceStatus ?? []).find((s) => s.id === subStatusId(sub.addr));
        const decoded = decodeStatus(entry?.value, { hub: sub.typeFlag === 1 });
        const base = {
          model: sub.model ?? '',
          hub: hubRef,
          addr: sub.addr,
          battery: decoded.battery,
        };
        const name = sub.name || sub.model || `HomGar ${hub.mid}-${sub.addr}`;
        if (decoded.ports) {
          decoded.ports.forEach((p, index) => {
            const port = index + 1;
            found.push({
              ...base,
              kind: VALVE_TYPE,
              platformId: `${hub.mid}-${sub.addr}-${port}`,
              name: decoded.ports.length > 1 ? `${name} ${port}` : name,
              port,
              watering: p.watering,
              duration: p.duration,
              volume: p.volume,
            });
          });
        } else if (
          [decoded.temperature, decoded.humidity, decoded.rain].some((v) => v !== undefined)
        ) {
          found.push({
            ...base,
            kind: SENSOR_TYPE,
            platformId: `${hub.mid}-${sub.addr}`,
            name,
            temperature: decoded.temperature,
            humidity: decoded.humidity,
            rain: decoded.rain,
          });
        }
      }
    }
    return found;
  }

  function diffEvents(gladys, next) {
    const events = [];
    if (reported) {
      for (const d of next) {
        const before = reported.get(d.platformId);
        if (!before) continue;
        const device = gladys.externalIds(d.kind, d.platformId).device;
        const data = { device, name: d.name };
        if (d.kind === VALVE_TYPE && d.watering !== before.watering) {
          events.push(
            d.watering
              ? { key: TRIGGERS.WATERING_STARTED, data: { ...data, duration: d.duration } }
              : { key: TRIGGERS.WATERING_STOPPED, data: { ...data, volume: d.volume } },
          );
        }
        if (
          d.battery !== undefined &&
          d.battery <= LOW_BATTERY &&
          !(before.battery <= LOW_BATTERY)
        ) {
          events.push({ key: TRIGGERS.LOW_BATTERY, data: { ...data, battery: d.battery } });
        }
      }
    }
    reported = new Map(
      next.map((d) => [d.platformId, { watering: d.watering, battery: d.battery }]),
    );
    return events;
  }

  return {
    /** Every device of the last sync, as Gladys discovery payloads. */
    buildDiscoveredDevices(gladys) {
      return devices.map((d) =>
        d.kind === VALVE_TYPE ? buildValveDevice(gladys, d) : buildSensorDevice(gladys, d),
      );
    },

    listDevices() {
      return devices;
    },

    findByExternalId(gladys, externalId) {
      return devices.find((d) => gladys.externalIds(d.kind, d.platformId).device === externalId);
    },

    /**
     * Read the cloud and publish states + scene events. Throttled to the
     * user's refresh interval unless `force`. Resolves `true` when it ran.
     */
    async refresh(gladys, config, { force = false } = {}) {
      if (!hasCredentials(config)) return false;
      if (!force && Date.now() - lastSync < config.poll_frequency * 1000 - POLL_TOLERANCE_MS) {
        return false;
      }
      const next = await readCloud(config);
      lastSync = Date.now();
      devices = next;
      await gladys.publishDiscoveredDevices(this.buildDiscoveredDevices(gladys));
      const states = next.flatMap((d) =>
        d.kind === VALVE_TYPE ? valveStates(gladys, d) : sensorStates(gladys, d),
      );
      if (states.length) await gladys.publishStates(states);
      for (const { key, data } of diffEvents(gladys, next)) {
        await gladys.publishSceneEvent(key, data);
      }
      return true;
    },

    /** Open (for `seconds`) or close one valve, then publish the new state. */
    async setValve(gladys, config, externalId, open, seconds = config.default_duration * 60) {
      const valve = this.findByExternalId(gladys, externalId);
      if (!valve || valve.kind !== VALVE_TYPE) throw new Error(`Unknown valve ${externalId}`);
      await clientFor(config).controlValve(valve.hub, {
        addr: valve.addr,
        port: valve.port,
        mode: open ? 1 : 0,
        duration: seconds,
      });
      valve.watering = open;
      await gladys.publishStates(valveStates(gladys, valve).slice(0, 1));
      return valve;
    },

    /** Check the credentials and count what the account holds. */
    async testConnection(config) {
      const found = await readCloud(config);
      return {
        valves: found.filter((d) => d.kind === VALVE_TYPE).length,
        sensors: found.filter((d) => d.kind === SENSOR_TYPE).length,
      };
    },
  };
}
