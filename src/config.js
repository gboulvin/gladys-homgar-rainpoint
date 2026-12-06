// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. DEFAULT_CONFIG mirrors the manifest defaults.
// -----------------------------------------------------------------------------

export const DEFAULT_CONFIG = {
  email: '',
  password: '',
  area_code: '33', // country calling code of the account
  app_type: 'homgar', // 'homgar' | 'rainpoint'
  // Seconds between two cloud reads (Gladys polls once a minute at most).
  poll_frequency: 300,
  // Minutes a valve stays open when switched on from Gladys.
  default_duration: 10,
};

/**
 * Merge the user config with the defaults and force the types.
 * The vendor offers no local API: the reserved GLADYS_PREFER_LOCAL key is
 * ignored (the manifest only declares the `cloud` transport).
 */
export function normalizeConfig(raw = {}) {
  const number = (key) => {
    const value = Number(raw[key] ?? DEFAULT_CONFIG[key]);
    return Number.isFinite(value) && value > 0 ? value : DEFAULT_CONFIG[key];
  };
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    email: String(raw.email ?? '').trim(),
    password: String(raw.password ?? ''),
    area_code: String(raw.area_code ?? DEFAULT_CONFIG.area_code)
      .replace(/^\+/, '')
      .trim(),
    poll_frequency: number('poll_frequency'),
    default_duration: number('default_duration'),
  };
}
