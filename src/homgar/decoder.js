// -----------------------------------------------------------------------------
// Decoder of the status strings reported by the cloud ("legacy" format: a
// header before ';', then comma-separated values / named tokens, valve ports
// separated by '|').
//
// LIMIT: the newer TLV format (prefix like "11#") needs the per-model tables of
// the vendor and is not decoded: such a device yields `{}` and is skipped.
// -----------------------------------------------------------------------------

const toCelsius = (tenthsFahrenheit) =>
  Math.round((((tenthsFahrenheit / 10 - 32) * 5) / 9) * 10) / 10;

const NO_READING = 255;

/** Battery slot of a legacy header: 1 = full, 2 = low, 0 = no data. */
function batteryFromSlot(slot) {
  if (slot === 1) return 100;
  if (slot >= 2) return 10;
  return undefined;
}

function negativeRssi(value) {
  return Number.isFinite(value) && value < 0 ? value : undefined;
}

function parseTokens(body) {
  const tokens = {};
  const values = [];
  for (const part of body.split(',')) {
    const [name, value] = part.split('=');
    if (value === undefined) values.push(Number(part));
    else tokens[name.trim()] = Number(value);
  }
  return { tokens, values };
}

/**
 * Decode a sensor / valve status string.
 * @param {string} raw
 * @param {{ hub?: boolean }} [options] hubs report the battery first, sensors the RSSI first
 * @returns {{ temperature?: number, humidity?: number, battery?: number, rssi?: number,
 *   ports?: Array<{ watering: boolean, duration: number, volume: number, endsAt?: number }> }}
 */
export function decodeStatus(raw, { hub = false } = {}) {
  if (typeof raw !== 'string' || raw.includes('#') || !raw.includes(';')) return {};
  const [header, ...rest] = raw.split(';');
  const body = rest.join(';');
  const slots = header.split(',').map(Number);
  const [batterySlot, rssiSlot] = hub ? [slots[1], slots[2]] : [slots[2], slots[1]];
  const result = {};
  const battery = batteryFromSlot(batterySlot);
  if (battery !== undefined) result.battery = battery;
  const rssi = negativeRssi(rssiSlot);
  if (rssi !== undefined) result.rssi = rssi;

  if (body.includes('|') || /^\d+,\d+,\d+,\d+,\d+,\d+$/.test(body.trim())) {
    // Valve: one section per port: state, volume (0.1 L), reserved, end epoch,
    // duration (s), reserved. The low nibble of the state is the work mode.
    result.ports = body.split('|').map((section) => {
      const [state, volume, , endEpoch, duration] = section.split(',').map(Number);
      const watering = (state & 0x0f) > 0;
      return {
        watering,
        duration: duration || 0,
        volume: Number.isFinite(volume) ? volume / 10 : 0,
        endsAt: watering && endEpoch > 1e9 ? endEpoch : undefined,
      };
    });
    return result;
  }

  const { tokens } = parseTokens(body);
  if (Number.isFinite(tokens.T) && Math.abs(tokens.T) < 32000) {
    result.temperature = toCelsius(tokens.T);
  }
  if (Number.isFinite(tokens.H) && tokens.H !== NO_READING) result.humidity = tokens.H;
  if (Number.isFinite(tokens.R)) result.rain = tokens.R / 10; // mm, device total
  return result;
}
