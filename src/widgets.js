// -----------------------------------------------------------------------------
// Dashboard widget `irrigation_status`: the valves (watering or idle), the
// probes' battery, and a refresh button. Contents are declarative; check them
// with `validateWidgetContent` (see test/widgets.test.js).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { hasCredentials } from './service.js';
import { VALVE_TYPE } from './devices/valve.js';

const logger = createLogger({ name: 'widgets' });

export const IRRIGATION_WIDGET = 'irrigation_status';
const ACTIONS = { REFRESH: 'refresh' };
const MAX_ITEMS = 8;

const T = {
  watering: { en: 'Watering', fr: 'Arrosage en cours', de: 'Bewässerung läuft', es: 'Regando' },
  idle: { en: 'Closed', fr: 'Fermée', de: 'Geschlossen', es: 'Cerrada' },
  notConfigured: {
    en: 'Set your HomGar / RainPoint account in the configuration.',
    fr: 'Renseignez votre compte HomGar / RainPoint dans la configuration.',
    de: 'Trage dein HomGar / RainPoint-Konto in der Konfiguration ein.',
    es: 'Indica tu cuenta HomGar / RainPoint en la configuración.',
  },
  noDevice: {
    en: 'No device yet: refresh to discover them.',
    fr: 'Aucun appareil : actualisez pour les découvrir.',
    de: 'Noch kein Gerät: aktualisiere, um sie zu finden.',
    es: 'Aún no hay dispositivos: actualiza para descubrirlos.',
  },
  lowBattery: {
    en: 'Low batteries',
    fr: 'Piles faibles',
    de: 'Schwache Batterien',
    es: 'Pilas bajas',
  },
  refresh: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
  refreshed: {
    en: 'Devices refreshed.',
    fr: 'Appareils actualisés.',
    de: 'Geräte aktualisiert.',
    es: 'Dispositivos actualizados.',
  },
};

export function createWidgets(service) {
  return {
    [IRRIGATION_WIDGET]: {
      async get(gladys, { config }) {
        logger.debug(`onWidgetGet <- ${IRRIGATION_WIDGET}`);
        if (!hasCredentials(config)) {
          return { ttl_seconds: 300, components: [{ type: 'text', text: T.notConfigured }] };
        }
        const devices = service.listDevices();
        const valves = devices.filter((d) => d.kind === VALVE_TYPE);
        const lowBattery = devices.filter((d) => d.battery !== undefined && d.battery <= 10);
        const components = [];
        if (valves.length === 0) {
          components.push({ type: 'text', text: T.noDevice });
        } else {
          components.push({
            type: 'status',
            items: valves.slice(0, MAX_ITEMS).map((v) => ({
              label: v.name,
              icon: 'droplet',
              value: v.watering ? T.watering : T.idle,
              color: v.watering ? WIDGET_COLORS.INFO : WIDGET_COLORS.NEUTRAL,
            })),
          });
        }
        components.push({
          type: 'value',
          label: T.lowBattery,
          icon: 'battery',
          value: lowBattery.length,
          color: lowBattery.length ? WIDGET_COLORS.WARNING : WIDGET_COLORS.SUCCESS,
        });
        components.push({
          type: 'button',
          label: T.refresh,
          icon: 'refresh-cw',
          style: 'secondary',
          action: { key: ACTIONS.REFRESH, params: {} },
        });
        return { ttl_seconds: 120, components };
      },

      async action(gladys, { actionKey, config }) {
        logger.info(`onWidgetAction <- ${IRRIGATION_WIDGET}.${actionKey}`);
        if (actionKey !== ACTIONS.REFRESH) throw new Error(`Unknown widget action: ${actionKey}`);
        await service.refresh(gladys, config, { force: true });
        return T.refreshed;
      },
    },
  };
}

/** Ask the core to re-pull every widget now (fire-and-forget). */
export function refreshWidgets(gladys) {
  gladys.requestWidgetRefresh(IRRIGATION_WIDGET);
}
