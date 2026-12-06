// -----------------------------------------------------------------------------
// Device type: SENSOR (soil moisture / weather / rain probes). Only the
// readings the probe really reports become features.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { batteryFeature } from './valve.js';

export const SENSOR_TYPE = 'sensor';
export const SENSOR_FEATURE = {
  TEMPERATURE: 'temperature',
  HUMIDITY: 'humidity',
  RAIN: 'rain',
  BATTERY: 'battery',
};

const base = { read_only: true, has_feedback: false, keep_history: true };

export function buildSensorDevice(gladys, sensor) {
  const ids = gladys.externalIds(SENSOR_TYPE, sensor.platformId);
  const features = [];
  if (sensor.temperature !== undefined) {
    features.push({
      ...base,
      name: 'Temperature',
      external_id: ids.feature(SENSOR_FEATURE.TEMPERATURE),
      category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
      unit: DEVICE_FEATURE_UNITS.CELSIUS,
      min: -50,
      max: 100,
    });
  }
  if (sensor.humidity !== undefined) {
    // A "HCS" probe sticks in the soil; the others measure the air.
    const soil = sensor.model.startsWith('HCS');
    features.push({
      ...base,
      name: soil ? 'Soil moisture' : 'Humidity',
      external_id: ids.feature(SENSOR_FEATURE.HUMIDITY),
      category: soil
        ? DEVICE_FEATURE_CATEGORIES.SOIL_MOISTURE_SENSOR
        : DEVICE_FEATURE_CATEGORIES.HUMIDITY_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
      unit: DEVICE_FEATURE_UNITS.PERCENT,
      min: 0,
      max: 100,
    });
  }
  if (sensor.rain !== undefined) {
    features.push({
      ...base,
      name: 'Rain (mm)',
      external_id: ids.feature(SENSOR_FEATURE.RAIN),
      category: DEVICE_FEATURE_CATEGORIES.PRECIPITATION_SENSOR,
      type: DEVICE_FEATURE_TYPES.PRECIPITATION_SENSOR.DECIMAL,
      min: 0,
      max: 100000,
    });
  }
  if (sensor.battery !== undefined) features.push(batteryFeature(ids));
  return {
    name: sensor.name,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features,
  };
}

export function sensorStates(gladys, sensor) {
  const ids = gladys.externalIds(SENSOR_TYPE, sensor.platformId);
  return Object.entries(SENSOR_FEATURE)
    .map(([, key]) => [key, sensor[key]])
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => ({ device_feature_external_id: ids.feature(key), state: value }));
}
