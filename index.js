// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration.
//
// Role of this file: wire the SDK to the device catalog (src/devices/). It holds
// NO hardware logic: all the control "work" lives in the device modules. This
// file only:
//   1. instantiates the SDK (connection, auth, reconnection: handled for you);
//   2. registers the event handlers BEFORE connect();
//   3. connects and publishes the discovered devices.
//
// Environment variables provided by the Gladys supervisor to the container:
//   - GLADYS_HOST_API_URL         (host API URL)
//   - GLADYS_INTEGRATION_TOKEN    (integration-scoped JWT)
//   - GLADYS_INTEGRATION_SELECTOR (integration identifier)
// The SDK reads them automatically: `new GladysIntegration()` is enough.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { handleConnected } from './src/connection.js';
import { createService, hasCredentials } from './src/service.js';
import { createSceneActions } from './src/scenes.js';
import { createWidgets, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const service = createService();
const SCENE_ACTIONS = createSceneActions(service);
const WIDGETS = createWidgets(service);

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// Read the cloud, publish devices/states/scene events; a failure is reported
// in the connection status instead of crashing the integration.
async function sync(force) {
  if (!hasCredentials(config)) {
    await gladys.setConnectionStatus(false, {
      en: 'Enter your HomGar / RainPoint account in the configuration.',
      fr: 'Renseignez votre compte HomGar / RainPoint dans la configuration.',
      de: 'Trage dein HomGar / RainPoint-Konto in der Konfiguration ein.',
      es: 'Indica tu cuenta HomGar / RainPoint en la configuración.',
    });
    return;
  }
  try {
    const ran = await service.refresh(gladys, config, { force });
    if (ran) {
      await gladys.setConnectionStatus(true);
      refreshWidgets(gladys);
    }
  } catch (err) {
    logger.error(`HomGar sync failed: ${err.message}`);
    await gladys
      .setConnectionStatus(false, {
        en: 'The HomGar cloud is unreachable or refused the account.',
        fr: 'Le cloud HomGar est injoignable ou a refusé le compte.',
        de: 'Die HomGar-Cloud ist nicht erreichbar oder hat das Konto abgelehnt.',
        es: 'La nube HomGar no responde o rechazó la cuenta.',
      })
      .catch(() => {});
  }
}

// --- Discovery ---------------------------------------------------------------
gladys.onScanRequest(async () => {
  await sync(true);
  await gladys.publishDiscoveredDevices(service.buildDiscoveredDevices(gladys));
});

// --- Command: open / close a valve --------------------------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  // Throwing sends a success:false acknowledgement to Gladys.
  await service.setValve(gladys, config, device.external_id, value === 1);
});

// --- Polling: every device poll shares one throttled cloud read --------------
gladys.onPoll(async () => {
  await sync(false);
});

// --- Manifest action: check the account --------------------------------------
gladys.onAction('test_connection', async () => {
  const { valves, sensors } = await service.testConnection(config);
  return {
    en: `Connected: ${valves} valve(s) and ${sensors} sensor(s) found.`,
    fr: `Connecté : ${valves} vanne(s) et ${sensors} capteur(s) trouvés.`,
    de: `Verbunden: ${valves} Ventil(e) und ${sensors} Sensor(en) gefunden.`,
    es: `Conectado: ${valves} válvula(s) y ${sensors} sensor(es) encontrados.`,
  };
});

// --- Scene actions and widgets -------------------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, config }),
  );
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await sync(true);
});

// --- Connection lifecycle ----------------------------------------------------
handleConnected(
  gladys,
  (raw) => {
    config = normalizeConfig(raw);
  },
  () => sync(true),
);

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the HomGar / RainPoint integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
