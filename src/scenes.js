// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed by the manifest key. The
// handlers receive RESOLVED fields and resolve the declared scalar outputs. A
// throw fails this action only. Scene triggers are fired by the service after a
// sync (see src/service.js), never as a consequence of these actions.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

export function createSceneActions(service) {
  return {
    async start_watering(gladys, { fields, config }) {
      logger.info(`Scene action start_watering <- ${fields.device}`);
      const minutes = fields.duration > 0 ? fields.duration : config.default_duration;
      await service.setValve(gladys, config, fields.device, true, minutes * 60);
      return { started: true };
    },

    async stop_watering(gladys, { fields, config }) {
      logger.info(`Scene action stop_watering <- ${fields.device}`);
      await service.setValve(gladys, config, fields.device, false);
      return { stopped: true };
    },

    async refresh_devices(gladys, { config }) {
      logger.info('Scene action refresh_devices');
      const refreshed = await service.refresh(gladys, config, { force: true });
      return { refreshed, devices: service.listDevices().length };
    },
  };
}
