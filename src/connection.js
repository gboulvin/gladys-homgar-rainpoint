// -----------------------------------------------------------------------------
// Connection lifecycle: what runs each time the SDK (re)connects to Gladys.
// -----------------------------------------------------------------------------

import { logger } from '@gladysassistant/integration-sdk';

/**
 * Re-read the configuration and sync on every (re)connection.
 * Nobody awaits an EventEmitter listener: an error escaping it would be an
 * unhandled rejection, which stops the container.
 * @param {object} gladys - The SDK client.
 * @param {(config: object) => void} configure - Receives the raw configuration.
 * @param {() => Promise<void>} sync - The first cloud read.
 */
export function handleConnected(gladys, configure, sync) {
  const onConnected = async () => {
    // When Gladys refuses the read, the SDK still holds the configuration it
    // read just before emitting 'connected'.
    configure(await gladys.getConfig().catch(() => gladys.config));
    await sync();
  };
  gladys.on('connected', () =>
    onConnected().catch((err) => logger.error(`Start failed: ${err.message}`)),
  );
}
