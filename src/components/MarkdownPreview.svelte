<script lang="ts">
  import { createEventDispatcher, onMount } from 'svelte';
  import { renderFastPreview, renderFullMarkdown } from '../markdown/renderers/deferred';
  import { validateLocalLinks } from '../runtime';
  import type { Heading, LinkValidationResult } from '../types';
  import { text, type Language } from '../i18n';
  import { enhanceCodeBlocks, createCopyFeedback } from '../markdown/codeTools';
  import { decodeAnchor, followDocumentLink, type LocalLink } from '../markdown/links';
  import { defaultReadingFocus, focusColors, type ReadingFocus } from '../readingFocus';

  export let content = '';
  export let outline: Heading[] = [];
  export let filePath = '';
  export let preferences: unknown = undefined;
  export let fallbackRenderStatus = '';
  export let readingFocus: ReadingFocus = defaultReadingFocus;
  export let initialScroll = 0;
  export let language: Language = 'zh';

  const dispatch = createEventDispatcher<{
    activeLine: number;
    openLocalFile: LocalLink;
    linkError: unknown;
    position: number;
    renderHtml: string;
    renderStatus: string;
    readingProgress: number;
    linkStatus: { broken: number; total: number; failed?: boolean };
  }>();
  let html = '';
  let previewHost: HTMLElement;
  let renderToken = 0;
  let scrollFrame = 0;
  let resizeObserver: ResizeObserver | undefined;
  let currentParagraph: HTMLElement[] = [];
  let paragraphs = new WeakMap<HTMLElement, HTMLElement[]>();
  let lastActiveLine = 0;
  let lastReadingProgress = -1;
  let imageOverlay: { src: string; source: string; scale: number } | null = null;
  let deferredRenderTimer = 0;
  let readingBlocks: HTMLElement[] = [];
  let blockTops: number[] = [];
  let blockLines = new WeakMap<HTMLElement, number>();
  let layoutDirty = true;
  let restoredPosition = false;
  const copyFeedback = createCopyFeedback(() => text[language].code);
  $: localizeTools(language, previewHost);
  function localizeTools(value: Language, host: HTMLElement | undefined) {
    copyFeedback.reset();
    if (host) {
      enhanceCodeBlocks(host, text[value].code);
      invalidateLayout();
    }
  }
  function invalidateLayout() {
    layoutDirty = true;
    scheduleReadingPositionUpdate();
  }
  $: focusMode = readingFocus.mode;
  $: scrollPosition = readingFocus.position;
  $: if (focusMode === 'scroll' && scrollPosition) {
    scheduleReadingPositionUpdate();
  } else {
    highlight(null);
  }

  onMount(() => {
    previewHost.addEventListener('click', handleClick);
    previewHost.addEventListener('auxclick', handleAuxClick);
    previewHost.addEventListener('keydown', handleLinkKey);
    previewHost.addEventListener('submit', preventSubmit);
    previewHost.addEventListener('scroll', scheduleReadingPositionUpdate, { passive: true });
    previewHost.addEventListener('pointerover', handleHover);
    previewHost.addEventListener('pointerleave', clearHover);
    previewHost.addEventListener('load', invalidateLayout, true);
    previewHost.addEventListener('toggle', invalidateLayout, true);
    resizeObserver = new ResizeObserver(invalidateLayout);
    resizeObserver.observe(previewHost);
    return () => {
      previewHost.removeEventListener('click', handleClick);
      previewHost.removeEventListener('auxclick', handleAuxClick);
      previewHost.removeEventListener('keydown', handleLinkKey);
      previewHost.removeEventListener('submit', preventSubmit);
      previewHost.removeEventListener('scroll', scheduleReadingPositionUpdate);
      previewHost.removeEventListener('pointerover', handleHover);
      previewHost.removeEventListener('pointerleave', clearHover);
      dispatch('position', previewHost.scrollTop);
      renderToken += 1;
      copyFeedback.reset();
      previewHost.removeEventListener('load', invalidateLayout, true);
      previewHost.removeEventListener('toggle', invalidateLayout, true);
      resizeObserver?.disconnect();
      if (scrollFrame) {
        cancelAnimationFrame(scrollFrame);
      }
      if (deferredRenderTimer) {
        clearTimeout(deferredRenderTimer);
      }
    };
  });

  $: void renderPreview(content, outline, filePath, preferences);

  async function renderPreview(source: string, headings: Heading[], markdownPath: string, prefs: unknown) {
    const token = ++renderToken;
    copyFeedback.reset();
    if (deferredRenderTimer) {
      clearTimeout(deferredRenderTimer);
      deferredRenderTimer = 0;
    }

    try {
      const quick = renderFastPreview(source, headings, markdownPath);
      applyRenderResult(quick, false);
      await tickAfterHtml();
      if (token !== renderToken) return;
      enhanceCodeBlocks(previewHost, text[language].code);
      if (!restoredPosition) {
        previewHost.scrollTop = initialScroll;
      }
      layoutDirty = true;
      resetReadingPosition();
      updateReadingPosition();
      deferredRenderTimer = window.setTimeout(() => {
        deferredRenderTimer = 0;
        void renderFullPreview(source, headings, markdownPath, prefs, token);
      }, 0);
    } catch (error) {
      if (token !== renderToken) return;
      copyFeedback.reset();
      html = `<pre class="markdown-render-error">${escapeHtml(String(error))}</pre>`;
      dispatch('renderStatus', fallbackRenderStatus);
      dispatch('renderHtml', html);
      await tickAfterHtml();
      if (token !== renderToken) return;
      layoutDirty = true;
      resetReadingPosition();
      updateReadingPosition();
    }
  }

  async function renderFullPreview(
    source: string,
    headings: Heading[],
    markdownPath: string,
    prefs: unknown,
    token: number
  ) {
    try {
      const result = await renderFullMarkdown(source, headings, markdownPath, prefs);
      if (token !== renderToken) return;
      const scroll = restoredPosition ? previewHost.scrollTop : initialScroll;
      applyRenderResult(result, true);
      await tickAfterHtml();
      if (token !== renderToken) return;
      enhanceCodeBlocks(previewHost, text[language].code);
      previewHost.scrollTop = scroll;
      restoredPosition = true;
      layoutDirty = true;
      resetReadingPosition();
      updateReadingPosition();
      if (shouldValidateLocalLinks(prefs) && result.linkTargets?.length) {
        try {
          const validation = await validateLocalLinks(
            markdownPath,
            result.linkTargets,
            Array.from(previewHost.querySelectorAll<HTMLElement>('[id]')).map((node) => node.id)
          );
          if (token === renderToken) applyLinkValidation(validation);
        } catch {
          if (token !== renderToken) return;
          dispatch('linkStatus', { broken: 0, total: 0, failed: true });
          dispatch('renderStatus', `${result.status} · ${text[language].preview.linkCheckFailed}`);
        }
      } else {
        dispatch('linkStatus', { broken: 0, total: 0 });
      }
    } catch (error) {
      if (token !== renderToken) return;
      copyFeedback.reset();
      html = `<pre class="markdown-render-error">${escapeHtml(String(error))}</pre>`;
      dispatch('renderStatus', fallbackRenderStatus);
      dispatch('renderHtml', html);
      await tickAfterHtml();
      if (token !== renderToken) return;
      layoutDirty = true;
      resetReadingPosition();
      updateReadingPosition();
    }
  }

  function applyRenderResult(result: { html: string; status: string }, isComplete: boolean) {
    copyFeedback.reset();
    html = result.html;
    dispatch('renderStatus', isComplete ? result.status : `${result.status}...`);
    dispatch('renderHtml', isComplete ? result.html : '');
    if (!isComplete) {
      dispatch('linkStatus', { broken: 0, total: 0 });
    }
  }

  export function scrollToLine(line: number) {
    const target = previewHost?.querySelector(`[data-outline-line="${line}"]`);
    target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    scheduleReadingPositionUpdate();
  }

  function handleAuxClick(event: MouseEvent) {
    const target = event.target as Element | null;
    if (event.button === 1 && target?.closest('a, area')) {
      handleClick(event);
    }
  }

  function handleLinkKey(event: KeyboardEvent) {
    if (event.key !== 'Enter' || !(event.target instanceof Element)) return;
    if (!event.target.matches('a[data-source-href], area[data-source-href]')) return;
    event.preventDefault();
    if (!event.repeat) followLink(event.target);
  }

  function followLink(node: Element) {
    followDocumentLink(node, filePath, {
      openFile: (target) => dispatch('openLocalFile', target),
      scroll: scrollToAnchor,
      error: (cause) => dispatch('linkError', cause)
    });
  }

  function preventSubmit(event: Event) {
    event.preventDefault();
  }

  function handleClick(event: MouseEvent) {
    const target = event.target as HTMLElement | null;
    const action = target?.closest('[data-mermaid-action]');
    if (action instanceof HTMLButtonElement) {
      event.preventDefault();
      handleMermaidAction(action);
      return;
    }

    const codeAction = target?.closest('[data-code-action]');
    if (codeAction instanceof HTMLButtonElement) {
      event.preventDefault();
      handleCodeAction(codeAction);
      return;
    }

    const link = target?.closest('a, area');
    if (link) {
      event.preventDefault();
      followLink(link);
      return;
    }

    const image = target?.closest('img');
    if (image instanceof HTMLImageElement) {
      event.preventDefault();
      imageOverlay = {
        src: image.currentSrc || image.src,
        source: image.dataset.sourceSrc ?? image.getAttribute('src') ?? '',
        scale: 1
      };
      return;
    }
    if (focusMode === 'click' && event.button === 0 && !target?.closest('button,input,summary,label')) {
      if (window.getSelection()?.isCollapsed === false) return;
      const block = readingBlockAt(target);
      highlight(block && currentParagraph.includes(block) ? null : block);
    }
  }

  export function scrollToAnchor(anchor: string) {
    if (!anchor) return;
    anchor = decodeAnchor(anchor);
    const target = previewHost?.querySelector(`#${CSS.escape(anchor)}, [name="${CSS.escape(anchor)}"]`);
    target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function scheduleReadingPositionUpdate() {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      updateReadingPosition();
    });
  }

  function resetReadingPosition() {
    highlight(null);
    lastActiveLine = -1;
    lastReadingProgress = -1;
  }

  function highlight(block: HTMLElement | null) {
    if (!block && !currentParagraph.length) return;
    const next = block ? paragraphs.get(block) : null;
    if (next === currentParagraph) return;
    for (const item of currentParagraph) item.classList.remove('current-reading-block');
    currentParagraph = next ?? [];
    for (const item of currentParagraph) item.classList.add('current-reading-block');
  }

  function readingBlockAt(target: EventTarget | null) {
    getReadingBlocks();
    let node = target instanceof Element ? target : null;
    while (node && node !== previewHost) {
      if (node instanceof HTMLElement && blockLines.has(node)) return node;
      node = node.parentElement;
    }
    return null;
  }

  function handleHover(event: PointerEvent) {
    if (focusMode === 'hover' && event.pointerType !== 'touch' && !event.buttons) {
      highlight(readingBlockAt(event.target));
    }
  }

  function clearHover() {
    if (focusMode === 'hover') highlight(null);
  }

  function updateReadingPosition() {
    if (!previewHost) return;
    const progress = calculateReadingProgress();
    if (progress !== lastReadingProgress) {
      lastReadingProgress = progress;
      dispatch('readingProgress', progress);
    }

    const blocks = getReadingBlocks();
    const nextBlock = findCurrentReadingBlock(blocks);
    if (focusMode === 'scroll') highlight(nextBlock);

    const activeLine = findActiveHeadingLine(nextBlock);
    if (activeLine !== lastActiveLine) {
      lastActiveLine = activeLine;
      dispatch('activeLine', activeLine);
    }
  }

  function calculateReadingProgress() {
    const maxScroll = previewHost.scrollHeight - previewHost.clientHeight;
    if (maxScroll <= 0) return 100;
    return Math.max(0, Math.min(100, Math.round((previewHost.scrollTop / maxScroll) * 100)));
  }

  function findCurrentReadingBlock(blocks: HTMLElement[]) {
    if (blocks.length === 0) return null;
    const maxScroll = previewHost.scrollHeight - previewHost.clientHeight;
    if (maxScroll > 0 && previewHost.scrollTop >= maxScroll - 2) {
      return blocks[blocks.length - 1] ?? null;
    }
    const fraction = focusMode === 'scroll' ? scrollPosition / 100 : 0.25;
    const focusY = previewHost.scrollTop + previewHost.clientHeight * fraction;
    let left = 0,
      right = blockTops.length;
    while (left < right) {
      const middle = (left + right) >>> 1;
      if (blockTops[middle] <= focusY) left = middle + 1;
      else right = middle;
    }
    return blocks[Math.max(0, left - 1)] ?? null;
  }

  function getReadingBlocks() {
    if (!previewHost) return [];
    if (!layoutDirty) return readingBlocks;
    const origin = previewHost.getBoundingClientRect().top - previewHost.scrollTop;
    // Keep one ordered index for scrolling, pointer targets and the outline.
    const blocks = previewHost.querySelectorAll<HTMLElement>(
      ':scope > :is(h1,h2,h3,h4,h5,h6,p,blockquote,dl,details,figure,pre,nav,section,table,' +
      '.markdown-mermaid,.markdown-properties,.markdown-frontmatter), ' +
      ':scope > :is(ul,ol) > li'
    );
    readingBlocks = [];
    blockTops = [];
    blockLines = new WeakMap();
    paragraphs = new WeakMap();
    let previousId: string | undefined;
    let group: HTMLElement[] = [];
    let headingLine = 0;
    for (const block of blocks) {
      if (block.offsetParent === null) continue;
      const rect = block.getBoundingClientRect();
      if (rect.height <= 0) continue;
      readingBlocks.push(block);
      blockTops.push(rect.top - origin);
      const id = block.dataset.sourceParagraph ?? block.parentElement?.dataset.sourceParagraph;
      if (!id || id !== previousId) group = [];
      previousId = id;
      group.push(block);
      paragraphs.set(block, group);
      headingLine = Number(block.dataset.outlineLine) || headingLine;
      blockLines.set(block, headingLine);
    }
    layoutDirty = false;
    return readingBlocks;
  }

  function findActiveHeadingLine(block: HTMLElement | null) {
    return block ? blockLines.get(block) || 0 : 0;
  }

  function applyLinkValidation(results: LinkValidationResult[]) {
    const broken = results.filter((result) => !result.ok);
    for (const result of results) {
      if (result.ok) continue;
      const nodes =
        result.kind === 'image'
          ? Array.from(previewHost?.querySelectorAll<HTMLElement>('img[data-source-src]') ?? []).filter(
              (node) => node.dataset.sourceSrc === result.href
            )
          : Array.from(previewHost?.querySelectorAll<HTMLElement>('a, area') ?? []).filter(
              (node) => node.dataset.sourceHref === result.href || node.getAttribute('href') === result.href
            );
      nodes.forEach((node) => {
        node.classList.add('markdown-broken-link');
        node.title = result.message ?? 'Local target not found';
      });
    }
    dispatch('linkStatus', { broken: broken.length, total: results.length });
  }

  function shouldValidateLocalLinks(value: unknown) {
    return Boolean((value as { validateLocalLinks?: boolean } | undefined)?.validateLocalLinks);
  }

  function handleMermaidAction(button: HTMLButtonElement) {
    const wrapper = button.closest<HTMLElement>('.markdown-mermaid');
    if (!wrapper) return;
    const action = button.dataset.mermaidAction;
    const current = Number(wrapper.dataset.mermaidScale ?? '1') || 1;
    const next =
      action === 'zoom-in'
        ? current + 0.15
        : action === 'zoom-out'
          ? current - 0.15
          : action === 'reset' || action === 'fit'
            ? 1
            : current;
    if (action === 'copy-source') {
      void copyFeedback.copy(
        button,
        wrapper.dataset.mermaidSource ?? button.parentElement?.dataset.mermaidSource ?? '',
        text[language].code.copySource
      );
      return;
    }
    wrapper.dataset.mermaidScale = String(Math.max(0.45, Math.min(2.4, next)));
    wrapper.classList.toggle('fit-width', action === 'fit');
    const svg = wrapper.querySelector<SVGElement>('svg');
    if (svg) {
      svg.style.transform = `scale(${wrapper.dataset.mermaidScale})`;
      svg.style.transformOrigin = 'top center';
    }
    invalidateLayout();
  }

  function handleCodeAction(button: HTMLButtonElement) {
    const pre = button.closest<HTMLElement>('pre');
    if (!pre) return;
    if (button.dataset.codeAction === 'copy') {
      const code = pre.querySelector(':scope > code');
      if (code) void copyFeedback.copy(button, code.textContent ?? '', text[language].code.copy);
      return;
    }
    if (button.dataset.codeAction === 'wrap') {
      button.setAttribute('aria-pressed', String(pre.classList.toggle('code-wrap')));
      invalidateLayout();
    }
  }

  function closeImageOverlay() {
    imageOverlay = null;
  }

  function zoomImage(delta: number) {
    if (!imageOverlay) return;
    imageOverlay = { ...imageOverlay, scale: Math.max(0.35, Math.min(3, imageOverlay.scale + delta)) };
  }

  async function tickAfterHtml() {
    await Promise.resolve();
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }

  function escapeHtml(value: string) {
    return value.replace(/[&<>"']/g, (char) => {
      switch (char) {
        case '&':
          return '&amp;';
        case '<':
          return '&lt;';
        case '>':
          return '&gt;';
        case '"':
          return '&quot;';
        default:
          return '&#39;';
      }
    });
  }
</script>

<article
  bind:this={previewHost}
  class="markdown-preview"
  data-reading-focus={focusMode}
  style:--focus-color={focusColors[readingFocus.color]}
  style:--focus-intensity={(readingFocus.markerOnly ? 0 : readingFocus.intensity) + '%'}
>
  {@html html}
</article>

{#if imageOverlay}
  <div class="image-preview-backdrop" role="presentation" on:click={closeImageOverlay}></div>
  <div class="image-preview-dialog" role="dialog" aria-label="Image preview">
    <div class="image-preview-toolbar">
      <span title={imageOverlay.source}>{imageOverlay.source}</span>
      <button type="button" on:click={() => zoomImage(-0.15)}>缩小</button>
      <button type="button" on:click={() => zoomImage(0.15)}>放大</button>
      <button type="button" on:click={() => void navigator.clipboard?.writeText(imageOverlay?.source ?? '')}
        >复制路径</button
      >
      <button type="button" on:click={closeImageOverlay}>关闭</button>
    </div>
    <div class="image-preview-stage">
      <img src={imageOverlay.src} alt="" style={`transform: scale(${imageOverlay.scale})`} />
    </div>
  </div>
{/if}
