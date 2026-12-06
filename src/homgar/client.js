// -----------------------------------------------------------------------------
// HomGar / RainPoint cloud client.
//
// The vendor offers no local API: every call goes through its cloud (the same
// REST API as the mobile app). Endpoints and payloads follow the Home Assistant
// integration brettmeyerowitz/homeassistant-homgar. `fetch` is injectable so the
// tests never touch the network. Never log the password or the token.
// -----------------------------------------------------------------------------

import { createHash } from 'node:crypto';

export const APP_CODES = { homgar: '1', rainpoint: '2' };
const BASE_URL = 'https://region3.homgarus.com';
const TOKEN_REJECTED = new Set([1001, 1004]);
const REQUEST_TIMEOUT_MS = 20_000;

const md5 = (text) => createHash('md5').update(text).digest('hex');

export class HomgarError extends Error {}

export class HomgarClient {
  /**
   * @param {{ email: string, password: string, areaCode: string, appType?: string }} credentials
   * @param {{ fetch?: typeof fetch, baseUrl?: string }} [options]
   */
  constructor(credentials, { fetch: fetchImpl = globalThis.fetch, baseUrl = BASE_URL } = {}) {
    this.credentials = credentials;
    this.fetch = fetchImpl;
    this.baseUrl = baseUrl;
    this.appCode = APP_CODES[credentials.appType] ?? APP_CODES.homgar;
    this.token = null;
  }

  async #call(method, path, { query, body, auth = true } = {}, retried = false) {
    const url = new URL(path, this.baseUrl);
    for (const [key, value] of Object.entries(query ?? {})) {
      url.searchParams.set(key, String(value));
    }
    const headers = { 'Content-Type': 'application/json', lang: 'en', appCode: this.appCode };
    if (auth) {
      if (!this.token) await this.login();
      Object.assign(headers, { auth: this.token, version: '1.16.1065', sceneType: '1' });
    }
    const response = await this.fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new HomgarError(`HomGar cloud answered HTTP ${response.status}`);
    const json = await response.json();
    if (auth && TOKEN_REJECTED.has(json.code) && !retried) {
      this.token = null; // one re-login, then the same call again
      return this.#call(method, path, { query, body, auth }, true);
    }
    return json;
  }

  async login() {
    const { email, password, areaCode } = this.credentials;
    const json = await this.#call(
      'POST',
      '/auth/basic/app/login',
      {
        auth: false,
        body: {
          areaCode,
          phoneOrEmail: email,
          password: md5(password),
          deviceId: md5(`${email}${areaCode}`),
        },
      },
      true,
    );
    if (json.code !== 0 || !json.data?.token) {
      throw new HomgarError(`HomGar login refused (code ${json.code})`);
    }
    this.token = json.data.token;
  }

  async #data(method, path, options, fallback) {
    const json = await this.#call(method, path, options);
    if (json.code !== 0) throw new HomgarError(`HomGar ${path} failed (code ${json.code})`);
    return json.data ?? fallback;
  }

  listHomes() {
    return this.#data('GET', '/app/member/appHome/list', {}, []);
  }

  listDevices(hid) {
    return this.#data('GET', '/app/device/getDeviceByHid', { query: { hid } }, []);
  }

  /** Status of several hubs: [{ mid, deviceName, productKey }]. */
  async getStatuses(hubs) {
    const list = await this.#data('POST', '/app/device/multipleDeviceStatus', { body: hubs }, []);
    return list.map(({ status, ...rest }) => ({ ...rest, subDeviceStatus: status ?? [] }));
  }

  /**
   * Open (mode 1, for `duration` seconds) or close (mode 0) one valve port.
   * The legacy RF hubs take the duration as is; a refusal throws.
   */
  async controlValve(hub, { addr, port, mode, duration }) {
    const json = await this.#call('POST', '/app/device/controlWorkMode', {
      body: {
        deviceName: hub.deviceName,
        productKey: hub.productKey,
        mid: String(hub.mid),
        addr,
        port,
        mode,
        duration: mode === 0 ? 0 : duration,
        param: '',
      },
    });
    // Code 4 is logged and tolerated by the reference integration.
    if (json.code !== 0 && json.code !== 4) {
      throw new HomgarError(`HomGar refused the valve command (code ${json.code})`);
    }
  }
}
