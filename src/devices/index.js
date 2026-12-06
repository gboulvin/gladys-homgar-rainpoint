// -----------------------------------------------------------------------------
// Device helpers. The devices are not static: they come from the HomGar cloud
// (src/service.js), one Gladys device per valve port and per probe. The feature
// builders live in valve.js and sensor.js; every feature carries `name`, `min`,
// `max`, `read_only` and `has_feedback` (Gladys stores them NOT NULL).
// -----------------------------------------------------------------------------

export { VALVE_TYPE } from './valve.js';
export { SENSOR_TYPE } from './sensor.js';
