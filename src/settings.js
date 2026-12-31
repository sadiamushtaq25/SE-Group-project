// Settings (D3 section 3.1, FR-2)
// Stores the difficulty level and the first mover. This is the only data kept between uses (NFR-11).

export const LEVELS = ['easy', 'medium', 'hard'];
export const FIRST_MOVERS = ['human', 'ai'];
export const DEFAULTS = Object.freeze({ level: 'medium', firstMover: 'human' });

const KEY = 'connect-four-settings';

/** Returns valid settings: any missing or invalid value is replaced by its default (EXC-2-1). */
export function validateSettings(s) {
  return {
    level: LEVELS.includes(s?.level) ? s.level : DEFAULTS.level,
    firstMover: FIRST_MOVERS.includes(s?.firstMover) ? s.firstMover : DEFAULTS.firstMover,
  };
}

/** Reads settings from storage (localStorage in the browser). Never throws. */
export function loadSettings(storage = globalThis.localStorage) {
  try {
    return validateSettings(JSON.parse(storage?.getItem(KEY) ?? 'null'));
  } catch {
    return { ...DEFAULTS };
  }
}

/** Validates and saves settings. Returns the values that were saved. Never throws. */
export function saveSettings(s, storage = globalThis.localStorage) {
  const valid = validateSettings(s);
  try {
    storage?.setItem(KEY, JSON.stringify(valid));
  } catch {
    // Storage can be blocked (private mode). The game still works for this session.
  }
  return valid;
}
