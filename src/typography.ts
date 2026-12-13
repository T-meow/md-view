export const fonts = {
  chinese: ['Microsoft YaHei UI', 'PingFang SC', 'SimSun', 'KaiTi', 'Source Han Sans SC', 'Source Han Serif SC'],
  latin: ['Segoe UI', 'Arial', 'Georgia', 'Times New Roman', 'Inter'],
  mono: ['Cascadia Code', 'Consolas', 'JetBrains Mono', 'Menlo']
};
export const defaultTypography = {
  chinese: fonts.chinese[0], latin: fonts.latin[0], mono: fonts.mono[0],
  size: 16, sourceSize: 14, leading: 1.75
};
export type Typography = typeof defaultTypography;
const key = 'md-view-typography-v1';

export function loadTypography(): Typography {
  const result = { ...defaultTypography };
  try {
    const value = JSON.parse(localStorage.getItem(key) || '{}');
    for (const family of ['chinese', 'latin', 'mono'] as const) {
      if (fonts[family].includes(value[family])) result[family] = value[family];
    }
    for (const prop of ['size', 'sourceSize'] as const) {
      if (Number.isFinite(value[prop])) result[prop] = Math.max(12, Math.min(24, value[prop]));
    }
    if (Number.isFinite(value.leading)) result.leading = Math.max(1.45, Math.min(2, value.leading));
  } catch { /* Use local defaults. */ }
  return result;
}

export function saveTypography(value: Typography) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Session only. */ }
}

export function typographyStyle(t: Typography) {
  return [
    `--body-font:"${t.latin}","${t.chinese}","PingFang SC",sans-serif`,
    `--source-font:"${t.mono}",Consolas,"${t.chinese}","PingFang SC",monospace`,
    `--body-size:${t.size}px`, `--source-size:${t.sourceSize}px`, `--text-leading:${t.leading}`
  ].join(';');
}
