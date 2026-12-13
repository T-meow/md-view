import type { Heading } from '../types';

export function headingAt(headings: Heading[], line: number) {
  let left = 0, right = headings.length;
  while (left < right) {
    const mid = (left + right) >>> 1;
    if (headings[mid].line <= line) left = mid + 1;
    else right = mid;
  }
  return headings[left - 1]?.line ?? 0;
}

export function documentStats(content: string) {
  const count = content.replace(/\s/gu, '').length;
  const cjk = content.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu)?.length ?? 0;
  const words = content.match(/[\p{Script=Latin}\p{Number}]+/gu)?.length ?? 0;
  return { count, minutes: count ? Math.max(1, Math.ceil(cjk / 400 + words / 220)) : 0 };
}

const storageKey = 'md-view-reading-positions-v1';
type Offsets = { source: number; preview: number; visual: number };
type Stored = Offsets & { path: string };
type Options = { path: string; sync: boolean };

function recent(): Stored[] {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || '[]');
    return Array.isArray(data) ? data.filter((item) => typeof item?.path === 'string') : [];
  } catch {
    return [];
  }
}

export function savedOffsets(path?: string): Offsets {
  const item = path ? recent().find((entry) => entry.path === path) : null;
  const offset = (n?: number) => n && Number.isFinite(n) && n > 0 ? n : 0;
  return { source: offset(item?.source), preview: offset(item?.preview), visual: offset(item?.visual) };
}

export function trackReading(host: HTMLElement, options: Options) {
  let offsets = savedOffsets(options.path);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const linked = new WeakMap<Element, number>();

  function persist() {
    clearTimeout(timer);
    timer = undefined;
    const path = options.path;
    if (!path) return;
    const other = recent().filter((entry) => entry.path !== path).slice(0, 49);
    try {
      localStorage.setItem(storageKey, JSON.stringify([{ path, ...offsets }, ...other]));
    } catch {
      // Tab-local positions remain available if persistent storage is full.
    }
  }

  function scroll(event: Event) {
    const pane = event.target;
    if (!(pane instanceof HTMLElement)) return;
    const kind = pane.matches('.cm-scroller') ? 'source' : pane.matches('.markdown-preview')
      ? 'preview' : pane.matches('.visual-editor') ? 'visual' : null;
    if (!kind) return;
    offsets[kind] = pane.scrollTop;
    if (options.path) {
      clearTimeout(timer);
      timer = setTimeout(persist, 300);
    }
    const expected = linked.get(pane);
    linked.delete(pane);
    if (!options.sync || kind === 'visual' || (expected !== undefined && Math.abs(expected - pane.scrollTop) < 1)) return;
    const range = pane.scrollHeight - pane.clientHeight;
    if (range <= 0) return;
    const other = host.querySelector<HTMLElement>(kind === 'source' ? '.markdown-preview' : '.cm-scroller');
    if (!other) return;
    const target = pane.scrollTop / range * (other.scrollHeight - other.clientHeight);
    if (Math.abs(other.scrollTop - target) < 1) return;
    other.scrollTop = target;
    linked.set(other, other.scrollTop);
  }
  host.addEventListener('scroll', scroll, true);
  return {
    update(next: Options) {
      if (options.path !== next.path && timer) persist();
      options = next;
    },
    destroy() {
      host.removeEventListener('scroll', scroll, true);
      if (timer) persist();
    }
  };
}
