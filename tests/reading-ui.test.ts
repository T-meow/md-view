import { afterEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import OutlinePanel from '../src/components/OutlinePanel.svelte';
import DocumentFind from '../src/components/DocumentFind.svelte';
import { text } from '../src/i18n';
import { documentStats, savedOffsets, trackReading } from '../src/state/reading';
import { extractHeadingsFromMarkdown } from '../src/outline';

afterEach(() => {
  document.body.replaceChildren();
  localStorage.clear();
});

it('links scrollable ranges in both directions and restores separate file positions', () => {
  const host = document.createElement('div');
  host.innerHTML = '<div class="cm-scroller"></div><div class="markdown-preview"></div>';
  const [source, preview] = [...host.children];
  for (const el of [source, preview]) {
    Object.defineProperties(el, {
      scrollHeight: { value: el === source ? 500 : 900 },
      clientHeight: { value: 100 }
    });
  }
  const path = 'D:/docs/a.md';
  const tracking = trackReading(host, { path, sync: true });
  source.scrollTop = 100;
  source.dispatchEvent(new Event('scroll'));
  expect(preview.scrollTop).toBe(200);
  preview.dispatchEvent(new Event('scroll'));
  preview.scrollTop = 600;
  preview.dispatchEvent(new Event('scroll'));
  expect(source.scrollTop).toBe(300);
  source.dispatchEvent(new Event('scroll'));
  tracking.update({ path, sync: false });
  preview.scrollTop = 480;
  preview.dispatchEvent(new Event('scroll'));
  expect(source.scrollTop).toBe(300);
  tracking.destroy();
  expect(savedOffsets(path)).toEqual({ preview: 480, source: 300, visual: 0 });
  expect(savedOffsets('D:/docs/b.md').preview).toBe(0);
});

it('lets readers find a heading inside a collapsed section without losing its fold', async () => {
  const headings = extractHeadingsFromMarkdown('# Start\n\n## Inside\n\n### Deep\n\n# End');
  const panel = mount(OutlinePanel, {
    target: document.body, props: { headings, strings: text.zh.panels, activeLine: 5 }
  });
  await tick();
  const selected = () => document.querySelector('.outline-row.active .outline-item')?.textContent?.trim();
  expect(selected()).toBe('Deep');
  document.querySelector<HTMLButtonElement>('.outline-toggle')!.click();
  await tick();
  expect(selected()).toBe('Start');
  const input = document.querySelector<HTMLInputElement>('.outline-tools input')!;
  input.value = 'deep';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await tick();
  expect(selected()).toBe('Deep');
  document.querySelector<HTMLButtonElement>('[aria-label="清除筛选"]')!.click();
  await tick();
  expect(selected()).toBe('Start');
  await unmount(panel);
});

it('searches for literal punctuation and ignores preview controls without rewriting content', async () => {
  const host = document.createElement('div');
  host.innerHTML = '<article class="markdown-preview"><p>A.B a.b axb</p><button>A.B</button></article>';
  document.body.append(host);
  const original = host.innerHTML;
  const panel = mount(DocumentFind, {
    target: document.body, props: { host, query: 'a.b', onClose: vi.fn(), onReplace: vi.fn() }
  });
  await tick();
  const count = () => document.querySelector('[aria-live]')?.textContent?.trim();
  expect(count()).toBe('1 / 2');
  document.querySelector<HTMLButtonElement>('[aria-label="下一处"]')!.click();
  await tick();
  expect(count()).toBe('2 / 2');
  expect(host.innerHTML).toBe(original);
  await unmount(panel);
});

it('counts mixed text without whitespace and estimates time', () => {
  expect(documentStats('中文 abc\n')).toEqual({ count: 5, minutes: 1 });
  expect(documentStats('词'.repeat(401)).minutes).toBe(2);
});
