import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';
import { createService } from '../src/service.js';
import { createSceneActions } from '../src/scenes.js';
import { createWidgets, IRRIGATION_WIDGET } from '../src/widgets.js';
import { decodeStatus } from '../src/homgar/decoder.js';
import { HomgarClient } from '../src/homgar/client.js';
// Fake HomGar cloud used by the tests: no network.
function fakeCloud({ valve = '1,0,0;0,0,0,0,0,0|0,0,0,0,0,0' } = {}) {
  const calls = [];
  const state = {
    valve,
    // Legacy sensor string: header (slot 1 = RSSI, slot 2 = battery) then tokens.
    sensor: '1,-60,1;T=687,H=42',
  };
  const client = {
    calls,
    state,
    async listHomes() {
      return [{ hid: 7 }];
    },
    async listDevices() {
      return [
        {
          mid: 100,
          deviceName: 'hub',
          productKey: 'pk',
          subDevices: [
            { addr: 1, name: 'Garden timer', model: 'HTV103FRF' },
            { addr: 2, name: 'Bed probe', model: 'HCS021FRF' },
          ],
        },
      ];
    },
    async getStatuses() {
      return [
        {
          mid: 100,
          subDeviceStatus: [
            { id: 'D01', value: state.valve },
            { id: 'D02', value: state.sensor },
          ],
        },
      ];
    },
    async controlValve(hub, command) {
      calls.push({ hub, ...command });
    },
  };
  return client;
}

const config = normalizeConfig({ email: 'a@b.c', password: 'secret', poll_frequency: 60 });
const setup = (options) => {
  const cloud = fakeCloud(options);
  const service = createService({ clientFactory: () => cloud });
  return { cloud, service, gladys: createFakeGladys() };
};

test('normalizeConfig fills defaults and coerces numbers', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
  const c = normalizeConfig({ area_code: '+49', poll_frequency: '600', default_duration: 'x' });
  assert.equal(c.area_code, '49');
  assert.equal(c.poll_frequency, 600);
  assert.equal(c.default_duration, DEFAULT_CONFIG.default_duration);
});

test('decodeStatus reads a sensor, a valve and ignores TLV payloads', () => {
  assert.deepEqual(decodeStatus('1,-60,1;T=687,H=42', {}), {
    rssi: -60,
    battery: 100,
    temperature: 20.4,
    humidity: 42,
  });
  const valve = decodeStatus('1,0,0;1,25,0,1900000000,300,0', {});
  assert.equal(valve.ports[0].watering, true);
  assert.equal(valve.ports[0].volume, 2.5);
  assert.equal(valve.ports[0].duration, 300);
  assert.deepEqual(decodeStatus('11#abcd', {}), {});
  assert.deepEqual(decodeStatus(undefined, {}), {});
});

test('a refresh publishes devices the fake Gladys accepts, with states', async () => {
  const { service, gladys } = setup();
  assert.equal(await service.refresh(gladys, config), true);
  const names = gladys.fake.discoveredDevices.map((d) => d.name).sort();
  assert.deepEqual(names, ['Bed probe', 'Garden timer 1', 'Garden timer 2']);
  for (const device of gladys.fake.discoveredDevices) {
    for (const f of device.features) {
      for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
        assert.notEqual(f[key], undefined, `${f.external_id} lacks ${key}`);
      }
      assert.ok(f.min <= f.max);
    }
  }
  const probe = gladys.fake.discoveredDevices.find((d) => d.name === 'Bed probe');
  assert.ok(
    gladys.fake.lastState(probe.features.find((f) => f.name === 'Temperature').external_id) ===
      20.4,
  );
});

test('a refresh is throttled to the refresh interval unless forced', async () => {
  const { service, gladys } = setup();
  const slow = { ...config, poll_frequency: 600 };
  assert.equal(await service.refresh(gladys, slow), true);
  assert.equal(await service.refresh(gladys, slow), false);
  assert.equal(await service.refresh(gladys, slow, { force: true }), true);
  assert.equal(await service.refresh(gladys, { ...slow, email: '' }), false, 'no account');
});

test('watering and battery changes fire scene events, the first sync none', async () => {
  const { service, gladys, cloud } = setup();
  await service.refresh(gladys, config, { force: true });
  assert.equal(gladys.fake.sceneEvents.length, 0);
  cloud.state.valve = '1,0,0;1,0,0,1900000000,300,0|0,0,0,0,0,0';
  cloud.state.sensor = '1,-60,2;T=687,H=42';
  await service.refresh(gladys, config, { force: true });
  assert.deepEqual(gladys.fake.sceneEvents.map((e) => e.key).sort(), [
    'low_battery',
    'watering_started',
  ]);
  cloud.state.valve = '1,0,0;0,40,0,0,0,0|0,0,0,0,0,0';
  await service.refresh(gladys, config, { force: true });
  assert.ok(
    gladys.fake.sceneEvents.some((e) => e.key === 'watering_stopped' && e.data.volume === 4),
  );
});

test('switching a valve sends the command and publishes the state', async () => {
  const { service, gladys, cloud } = setup();
  await service.refresh(gladys, config, { force: true });
  const valve = gladys.fake.discoveredDevices.find((d) => d.name === 'Garden timer 1');
  await gladys.fake.setValue?.(valve, valve.features[0], 1).catch(() => {});
  await service.setValve(gladys, config, valve.external_id, true);
  assert.deepEqual(
    { mode: cloud.calls[0].mode, duration: cloud.calls[0].duration, port: cloud.calls[0].port },
    { mode: 1, duration: 600, port: 1 },
  );
  assert.equal(gladys.fake.lastState(valve.features[0].external_id), 1);
  await service.setValve(gladys, config, valve.external_id, false);
  assert.equal(cloud.calls[1].mode, 0);
  await assert.rejects(service.setValve(gladys, config, 'nope', true));
});

test('scene actions start, stop and refresh', async () => {
  const { service, gladys, cloud } = setup();
  const actions = createSceneActions(service);
  assert.deepEqual(await actions.refresh_devices(gladys, { config }), {
    refreshed: true,
    devices: 3,
  });
  const id = gladys.fake.discoveredDevices.find((d) => d.name === 'Garden timer 1').external_id;
  assert.deepEqual(
    await actions.start_watering(gladys, { fields: { device: id, duration: 5 }, config }),
    { started: true },
  );
  assert.equal(cloud.calls[0].duration, 300);
  assert.deepEqual(await actions.stop_watering(gladys, { fields: { device: id }, config }), {
    stopped: true,
  });
});

test('the widget content is valid, before and after discovery', async () => {
  const { service, gladys } = setup();
  const widget = createWidgets(service)[IRRIGATION_WIDGET];
  const get = (cfg) =>
    widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config: cfg });
  assert.deepEqual(validateWidgetContent(await get(normalizeConfig())), []);
  assert.deepEqual(validateWidgetContent(await get(config)), []);
  await service.refresh(gladys, config, { force: true });
  const content = await get(config);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].items.length, 2);
  assert.match(
    await widget.action(gladys, { actionKey: 'refresh', config }).then((m) => m.en),
    /refreshed/,
  );
  await assert.rejects(widget.action(gladys, { actionKey: 'x', config }));
});

test('the cloud client logs in with hashed credentials and re-logs in once', async () => {
  const requests = [];
  let rejectOnce = true;
  const fetchImpl = async (url, init) => {
    requests.push({ path: new URL(url).pathname, headers: init.headers, body: init.body });
    const path = new URL(url).pathname;
    const reply = (json) => ({ ok: true, json: async () => json });
    if (path === '/auth/basic/app/login')
      return reply({ code: 0, data: { token: 't' + requests.length } });
    if (rejectOnce) {
      rejectOnce = false;
      return reply({ code: 1001 });
    }
    return reply({ code: 0, data: [{ hid: 1 }] });
  };
  const client = new HomgarClient(
    { email: 'a@b.c', password: 'pw', areaCode: '33', appType: 'rainpoint' },
    { fetch: fetchImpl },
  );
  assert.deepEqual(await client.listHomes(), [{ hid: 1 }]);
  const login = JSON.parse(requests[0].body);
  assert.equal(login.password, '8fe4c11451281c094a6578e6ddbf5eed');
  assert.equal(requests[0].headers.appCode, '2');
  assert.equal(requests.filter((r) => r.path === '/auth/basic/app/login').length, 2);
  assert.ok(requests.at(-1).headers.auth);
});
