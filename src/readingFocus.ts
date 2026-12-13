export const focusModes = ['scroll', 'hover', 'click', 'off'] as const;
export const focusColors = {
  theme: 'var(--primary)',
  amber: '#dc9412',
  mint: '#16a583',
  blue: '#5286ed',
  rose: '#dd6284'
};
export type ReadingFocus = {
  mode: (typeof focusModes)[number];
  color: keyof typeof focusColors;
  intensity: number;
  position: number;
  markerOnly: boolean;
};

export const defaultReadingFocus: ReadingFocus = {
  mode: 'scroll',
  color: 'theme',
  intensity: 14,
  position: 25,
  markerOnly: false
};

const key = 'md-view-reading-focus-v1';

// A single source paragraph can produce several HTML elements (e.g. a
// heading followed by a list). Only a whitespace-only line separates them.
export function paragraphIds(lines: string[]) {
  let id = 0;
  return lines.map((line, i) => {
    if (!line.trim()) id = 0;
    else if (!id) id = i + 1;
    return id;
  });
}

export function loadReadingFocus(): ReadingFocus {
  const result = { ...defaultReadingFocus };
  try {
    if (localStorage.getItem('md-view-reading-focus-enabled') === 'false') result.mode = 'off';
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    if (focusModes.includes(saved.mode)) result.mode = saved.mode;
    if (Object.keys(focusColors).includes(saved.color)) result.color = saved.color;
    if (Number.isFinite(saved.intensity)) result.intensity = Math.max(5, Math.min(35, saved.intensity));
    if (Number.isFinite(saved.position)) result.position = Math.max(15, Math.min(75, saved.position));
    result.markerOnly = saved.markerOnly === true;
  } catch {
    // Reading should still work with inaccessible or malformed preferences.
  }
  return result;
}

export function saveReadingFocus(value: ReadingFocus) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Keep the in-memory choice for this session.
  }
}
