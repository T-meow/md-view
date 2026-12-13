import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, unmount } from 'svelte';
import { renderLiteMarkdown } from '../src/markdown/renderers/lite';
import { renderPlusMarkdown } from '../src/markdown/renderers/plus';
import { defaultPlusPreferences } from '../src/plusPreferences';
import { resolveLocalPath } from '../src/fileAssets';

const mocks = vi.hoisted(() => ({ full: vi.fn(), external: vi.fn() }));
vi.mock('../src/runtime', () => ({
  openExternalUrl: mocks.external,
  validateLocalLinks: vi.fn(async () => [])
}));
vi.mock('../src/markdown/renderers/deferred', async () => {
  const { renderFastMarkdown } = await import('../src/markdown/renderers/fast');
  return {
    renderFastPreview: (source: string, headings: [], markdownPath: string) =>
      renderFastMarkdown(source, { headings, markdownPath }),
    renderFullMarkdown: mocks.full
  };
});
import PreviewHarness from './fixtures/PreviewHarness.svelte';

let app: ReturnType<typeof mount<PreviewHarness>> | undefined;
const local = vi.fn();
const filePath = 'D:/Projects/示例项目/README.md';
it('keeps a relative destination beside a document at the filesystem root', () => {
  expect(resolveLocalPath('guide.md?mode=read#intro', '/index.md')).toBe('/guide.md');
});
beforeEach(() => {
  local.mockReset();
  mocks.external.mockReset().mockResolvedValue(undefined);
  mocks.full.mockReset();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
    setTimeout(() => callback(0), 0)
  );
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
  // JSDOM does not expose CSS.escape; escape selector metacharacters for anchor tests.
  vi.stubGlobal('CSS', {
    escape: (value: string) =>
      value.replace(/[^a-zA-Z0-9_-]/gu, (char) => `\\${char.codePointAt(0)!.toString(16)} `)
  });
});
afterEach(async () => {
  if (app) await unmount(app);
  app = undefined;
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

async function setup(content: string) {
  app = mount(PreviewHarness, {
    target: document.body,
    props: { content, filePath, onOpenLocalFile: local }
  });
  await vi.waitFor(() => expect(document.querySelector('.markdown-preview a')).not.toBeNull());
  return document.querySelector<HTMLAnchorElement>('.markdown-preview a')!;
}
function click(link: Element, type: 'click' | 'auxclick' = 'click') {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: type === 'auxclick' ? 1 : 0 });
  (link.querySelector('strong') ?? link).dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
}

describe.each(['Lite', 'Plus'])('%s local document navigation', (edition) => {
  beforeEach(() => {
    mocks.full.mockImplementation((source, headings, markdownPath) =>
      edition === 'Lite'
        ? renderLiteMarkdown(source, { headings, markdownPath })
        : renderPlusMarkdown(
            source,
            { headings, markdownPath },
            { ...defaultPlusPreferences, mermaidEnabled: false }
          )
    );
  });

  it.each([
    ['docs/人物设定.md', 'D:/Projects/示例项目/docs/人物设定.md'],
    ['../其他项目/说明.markdown', 'D:/Projects/示例项目/../其他项目/说明.markdown'],
    ['docs/%E4%B8%AD%E6%96%87%20%E6%96%87%E4%BB%B6.md', 'D:/Projects/示例项目/docs/中文 文件.md'],
    ['file:///D:/Notes/%E6%96%87%E6%A1%A3.md', 'D:/Notes/文档.md'],
    ['D:/Notes/文档.md', 'D:/Notes/文档.md'],
    ['docs/说明.txt', 'D:/Projects/示例项目/docs/说明.txt']
  ])('opens %s inside the application', async (href, path) => {
    const link = await setup(`[**跳转文件**](<${href}>)`);
    expect(link.hasAttribute('href')).toBe(false);
    expect(link.getAttribute('role')).toBe('link');
    expect(link.tabIndex).toBe(0);
    click(link);
    expect(local).toHaveBeenCalledExactlyOnceWith({ path, anchor: undefined });
    expect(mocks.external).not.toHaveBeenCalled();
  });

  it('handles surrounding whitespace in HTML link destinations', async () => {
    const link = await setup('<a href=" docs/人物.md ">local</a><a href=" https://example.com/ ">external</a>');
    click(link);
    expect(local).toHaveBeenCalledExactlyOnceWith({ path: 'D:/Projects/示例项目/docs/人物.md', anchor: undefined });
    expect(mocks.external).not.toHaveBeenCalled();
    click(document.querySelectorAll<HTMLAnchorElement>('.markdown-preview a')[1]);
    expect(mocks.external).toHaveBeenCalledExactlyOnceWith('https://example.com/');
  });

  it('keeps the file fragment for a single decoding at the destination', async () => {
    const anchor = encodeURIComponent('章节-100%20');
    const link = await setup(`[章节](docs/人物.md#${anchor})`);
    click(link);
    expect(local).toHaveBeenCalledExactlyOnceWith({
      path: 'D:/Projects/示例项目/docs/人物.md',
      anchor
    });
    expect(mocks.external).not.toHaveBeenCalled();
    mocks.full.mockResolvedValueOnce({ html: '<h2 id="章节-100%20">Destination</h2>', status: 'Full' });
    app!.replaceContent('destination');
    await vi.waitFor(() => expect(document.querySelector('.markdown-preview h2')).not.toBeNull());
    const heading = document.querySelector<HTMLElement>('.markdown-preview h2')!;
    const scroll = vi.fn();
    Object.defineProperty(heading, 'scrollIntoView', { configurable: true, value: scroll });
    app!.scrollToAnchor(local.mock.lastCall![0].anchor);
    expect(scroll).toHaveBeenCalledOnce();
  });

  it.each([
    ['http://example.com/note.md', 'http://example.com/note.md'],
    ['https://example.com/note.md', 'https://example.com/note.md'],
    ['http://localhost:3000/docs', 'http://localhost:3000/docs'],
    ['tel:123', 'tel:123'],
    ['mailto:hello@example.com', 'mailto:hello@example.com'],
    ['//example.com/note.md', 'https://example.com/note.md']
  ])(
    'still opens external %s using the system browser',
    async (href, expectedUrl) => {
      const link = await setup(`[网站](${href})`);
      click(link);
      expect(mocks.external).toHaveBeenCalledExactlyOnceWith(expectedUrl);
      expect(local).not.toHaveBeenCalled();
    }
  );

  it.each([
    ['docs/说明.md', 'D:/Projects/示例项目/docs/说明.md'],
    ['../MONSTER%20MUSCOMORPH/Preview.cmd', 'D:/Projects/示例项目/../MONSTER MUSCOMORPH/Preview.cmd'],
    ['../MONSTER%20MUSCOMORPH/godot/project.godot', 'D:/Projects/示例项目/../MONSTER MUSCOMORPH/godot/project.godot']
  ])('routes middle-clicks on %s to the local file handler', async (href, path) => {
    const link = await setup(`[**打开文件**](<${href}>)`);
    click(link, 'auxclick');
    expect(local).toHaveBeenCalledExactlyOnceWith({ path, anchor: undefined });
    expect(mocks.external).not.toHaveBeenCalled();
  });

  it('opens protocol-relative web links over HTTPS on middle-click', async () => {
    const link = await setup('[网站](//example.com/note.md)');
    expect(link.getAttribute('href')).toBe('https://example.com/note.md');
    click(link, 'auxclick');
    expect(mocks.external).toHaveBeenCalledExactlyOnceWith('https://example.com/note.md');
    expect(local).not.toHaveBeenCalled();
  });

  it('activates a local link from the keyboard without resolving against the page', async () => {
    const link = await setup('[local](./guide.md#start)');
    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    link.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(local).toHaveBeenCalledExactlyOnceWith({
      path: 'D:/Projects/示例项目/./guide.md',
      anchor: 'start'
    });
    expect(mocks.external).not.toHaveBeenCalled();
  });

  it('does not hand internal or malformed URLs to the WebView or system browser', async () => {
    const urls = [
      'http://tauri.localhost/#intro', '//TAURI.localhost./', 'https://asset.localhost/image',
      'http://ipc.localhost/', 'http://127.0.0.1:1420/', 'https:relative', 'https://', '?query'
    ];
    await setup(urls.map((url) => `<a href="${url}" target="_blank">test</a>`).join(' '));
    const links = document.querySelectorAll('.markdown-preview a');
    expect(links).toHaveLength(urls.length);
    for (const link of links) {
      expect(link.hasAttribute('href')).toBe(false);
      click(link);
      click(link, 'auxclick');
    }
    expect(mocks.external).not.toHaveBeenCalled();
    expect(local).not.toHaveBeenCalled();
  });

  it('uses the actual destination of a linked image, ignoring supplied routing metadata', async () => {
    const link = await setup(
      '<a href="https://example.org/page" data-local-file="C:/fake.md" data-source-href="#fake">' +
        '<img src="https://example.org/picture.png"></a>'
    );
    click(link.querySelector('img')!);
    expect(mocks.external).toHaveBeenCalledExactlyOnceWith('https://example.org/page');
    expect(local).not.toHaveBeenCalled();
  });

  it.each(['href', 'xlink:href'])('routes SVG %s links through the system browser', async (attribute) => {
    await setup(`<svg xmlns="http://www.w3.org/2000/svg"><a ${attribute}="https://example.com/"><text>Website</text></a></svg>`);
    const link = document.querySelector('.markdown-preview svg a')!;
    click(link);
    expect(mocks.external).toHaveBeenCalledExactlyOnceWith('https://example.com/');
    expect(local).not.toHaveBeenCalled();
  });

  it('routes image-map links through the same handler', async () => {
    await setup('<a href="#intro">anchor</a><map name="map"><area shape="rect" coords="0,0,10,10" href="https://example.com/map"></map>');
    click(document.querySelector('.markdown-preview area')!, 'auxclick');
    expect(mocks.external).toHaveBeenCalledExactlyOnceWith('https://example.com/map');
  });
});

it('scrolls to an encoded in-document anchor without opening a file or browser', async () => {
  const anchor = '章节-100%20';
  mocks.full.mockResolvedValue({
    html: `<a href="#${encodeURIComponent(anchor)}" data-local-anchor="${encodeURIComponent(anchor)}">章节</a><h2 id="${anchor}">标题</h2>`,
    status: 'Full'
  });
  const link = await setup('document');
  const heading = document.querySelector<HTMLElement>('.markdown-preview h2')!;
  const scroll = vi.fn();
  Object.defineProperty(heading, 'scrollIntoView', { configurable: true, value: scroll });
  click(link);
  expect(scroll).toHaveBeenCalledOnce();
  expect(local).not.toHaveBeenCalled();
  expect(mocks.external).not.toHaveBeenCalled();
});
