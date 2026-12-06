// -----------------------------------------------------------------------------
// Device type: VALVE (one Gladys device per valve port of an irrigation timer).
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const VALVE_TYPE = 'valve';
export const VALVE_FEATURE = { ON_OFF: 'on-off', VOLUME: 'volume', BATTERY: 'battery' };

export function buildValveDevice(gladys, valve) {
  const ids = gladys.externalIds(VALVE_TYPE, valve.platformId);
  const features = [
    {
      name: 'Valve',
      external_id: ids.feature(VALVE_FEATURE.ON_OFF),
      category: DEVICE_FEATURE_CATEGORIES.SWITCH,
      type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
      min: 0,
      max: 1,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    },
    {
      name: 'Last watering volume',
      external_id: ids.feature(VALVE_FEATURE.VOLUME),
      category: DEVICE_FEATURE_CATEGORIES.VOLUME_SENSOR,
      type: DEVICE_FEATURE_TYPES.VOLUME_SENSOR.DECIMAL,
      unit: DEVICE_FEATURE_UNITS.LITER,
      min: 0,
      max: 100000,
      read_only: true,
      has_feedback: false,
      keep_history: true,
    },
  ];
  if (valve.battery !== undefined) features.push(batteryFeature(ids));
  return {
    name: valve.name,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features,
  };
}

export function batteryFeature(ids) {
  return {
    name: 'Battery',
    external_id: ids.feature(VALVE_FEATURE.BATTERY),
    category: DEVICE_FEATURE_CATEGORIES.BATTERY,
    type: DEVICE_FEATURE_TYPES.BATTERY.INTEGER,
    unit: DEVICE_FEATURE_UNITS.PERCENT,
    min: 0,
    max: 100,
    read_only: true,
    has_feedback: false,
    keep_history: true,
  };
}

export function valveStates(gladys, valve) {
  const ids = gladys.externalIds(VALVE_TYPE, valve.platformId);
  const states = [
    {
      device_feature_external_id: ids.feature(VALVE_FEATURE.ON_OFF),
      state: valve.watering ? 1 : 0,
    },
    { device_feature_external_id: ids.feature(VALVE_FEATURE.VOLUME), state: valve.volume },
  ];
  if (valve.battery !== undefined) {
    states.push({
      device_feature_external_id: ids.feature(VALVE_FEATURE.BATTERY),
      state: valve.battery,
    });
  }
  return states;
}
