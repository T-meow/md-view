<script lang="ts">
  import { createEventDispatcher, onMount, onDestroy, tick } from 'svelte';
  import DOMPurify from 'dompurify';
  import { marked } from 'marked';
  import { toImageAssetSrc } from '../fileAssets';
  import { decodeAnchor, followDocumentLink, prepareDocumentLinks, type LocalLink } from '../markdown/links';
  import { headingAliases } from '../markdown/renderers/shared';
  import { text, type VisualText } from '../i18n';
  import type { Heading } from '../types';

  export let value = '';
  export let outline: Heading[] = [];
  export let strings: VisualText = text.zh.visual;
  export let filePath = '';
  export let initialScroll = 0;

  const dispatch = createEventDispatcher<{
    change: string;
    position: number;
    sourceLine: number;
    openLocalFile: LocalLink;
    linkError: unknown;
  }>();
  let host: HTMLElement;
  let lastRendered = '';
  let lastRenderedPath = '';
  let lastEmitted = '';
  let renderId = 0;
  let savedRange: Range | null = null;
  let rawBlocks = new Map<string, string>();
  let sourceBlocks = new WeakMap<HTMLElement, { raw: string; html: string; start: string | null }>();

  marked.setOptions({
    gfm: true,
    breaks: false
  });

  onMount(() => {
    document.execCommand('defaultParagraphSeparator', false, 'p');
    host.addEventListener('click', handleLink);
    host.addEventListener('scroll', reportSection, { passive: true });
    host.addEventListener('click', reportSection);
    host.addEventListener('auxclick', handleLink);
    renderEditor(value);
    void tick().then(() => {
      if (host) host.scrollTop = initialScroll;
    });
    return () => {
      host.removeEventListener('click', handleLink);
      host.removeEventListener('scroll', reportSection);
      host.removeEventListener('click', reportSection);
      host.removeEventListener('auxclick', handleLink);
    };
  });
  onDestroy(() => {
    if (host) dispatch('position', host.scrollTop);
  });

  $: if (host && ((value !== lastRendered && value !== lastEmitted) || filePath !== lastRenderedPath)) {
    renderEditor(value);
  }

  $: if (host) {
    void tick().then(annotateHeadings);
  }

  function handleLink(event: MouseEvent) {
    const node = event.target instanceof Element ? event.target.closest('a, area') : null;
    if (!node || event.button > 1) return;
    event.preventDefault();
    // A plain click should only place the caret in editable text.
    if (!event.ctrlKey && !event.metaKey && event.button !== 1) return;
    followDocumentLink(node, filePath, {
      openFile: (target) => dispatch('openLocalFile', target),
      scroll: (anchor) => {
        const id = decodeAnchor(anchor);
        const counts = new Map<string, number>();
        const heading = outline.find((item) => item.anchor === id) ??
          outline.find((item, index) => headingAliases(item, index, counts).includes(id));
        if (heading) scrollToLine(heading.line);
      },
      error: (cause) => dispatch('linkError', cause)
    });
  }

  function renderEditor(source: string) {
    renderId += 1;
    rawBlocks = new Map();
    sourceBlocks = new WeakMap();
    host.replaceChildren(buildVisualContent(source));
    if (!host.childNodes.length) host.innerHTML = '<p><br></p>';
    lastRendered = source;
    lastRenderedPath = filePath;
    lastEmitted = source;
    annotateHeadings();
  }

  function buildVisualContent(source: string) {
    source = source.replace(/\r\n?/g, '\n');
    const tokens = marked.lexer(source) as any[];
    const fragment = document.createDocumentFragment();
    const append = (html: string, raw: string) => {
      const template = document.createElement('template');
      template.innerHTML = html;
      if (template.content.children.length === 1) {
        const block = template.content.firstElementChild as HTMLElement;
        sourceBlocks.set(block, { raw, html: block.innerHTML, start: block.getAttribute('start') });
      }
      fragment.append(template.content);
    };
    let cursor = 0;
    for (const [index, token] of tokens.entries()) {
      const start = source.indexOf(token.raw, cursor);
      if (start < 0) {
        // Keep unusual syntax intact if lexer offsets cannot be recovered safely.
        fragment.replaceChildren();
        append(unsupportedBlock(source, 0), source);
        return fragment;
      }
      const gap = source.slice(cursor, start);
      // Marked stores reference definitions outside the token list.
      if (gap.trim()) append(unsupportedBlock(gap, -index - 1), gap);
      append(tokenToHtml(token, index), token.raw);
      cursor = start + token.raw.length;
    }
    const tail = source.slice(cursor);
    if (tail.trim()) append(unsupportedBlock(tail, tokens.length), tail);
    return fragment;
  }

  function tokenToHtml(token: any, index: number) {
    if (!token || token.type === 'space') return '';
    if (isUnsupportedToken(token)) {
      return unsupportedBlock(token.raw ?? token.text ?? '', index);
    }

    try {
      const html = marked.parser([token], { async: false }) as string;
      return DOMPurify.sanitize(prepareEditorHtml(html), {
        FORBID_TAGS: ['form'],
        FORBID_ATTR: ['action', 'formaction', 'form', 'formtarget'],
        ADD_ATTR: ['class', 'target', 'rel', 'src', 'alt', 'href', 'data-original-src'],
        ADD_URI_SAFE_ATTR: ['src'],
        ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel|data|blob|asset):|[^a-z]|[a-z+.-]+(?:[^a-z+.-:]|$))/i
      });
    } catch {
      return unsupportedBlock(token.raw ?? token.text ?? '', index);
    }
  }

  function prepareEditorHtml(html: string) {
    const template = document.createElement('template');
    template.innerHTML = html;
    prepareDocumentLinks(template.content, filePath, { editing: true });
    const images = template.content.querySelectorAll('img');
    images.forEach((node) => {
      const source = node.getAttribute('src');
      const nextSource = toImageAssetSrc(source, filePath);
      if (!nextSource || nextSource === source) return;
      node.setAttribute('data-original-src', source ?? '');
      node.setAttribute('src', nextSource);
    });
    return template.innerHTML;
  }

  function isUnsupportedToken(token: any) {
    return ['html', 'def'].includes(token.type);
  }

  function unsupportedBlock(raw: string, index: number) {
    const id = `raw-${renderId}-${index}`;
    rawBlocks.set(id, raw);
    return `<pre class="visual-unsupported" data-raw-id="${id}" data-raw="${escapeAttribute(raw)}" contenteditable="false"><code>${escapeHtml(raw)}</code></pre>`;
  }

  function runCommand(command: string, argument?: string) {
    host.focus();
    restoreSelection();
    document.execCommand(command, false, argument);
    emitChange();
  }

  function setBlock(tagName: string) {
    runCommand('formatBlock', tagName);
  }

  function insertLink() {
    const url = window.prompt(strings.linkPrompt);
    if (!url) return;
    runCommand('createLink', url);
  }

  function insertCodeBlock() {
    insertHtml(`<pre><code>${escapeHtml(strings.codePlaceholder)}</code></pre><p><br></p>`);
  }

  function insertRule() {
    insertHtml('<hr><p><br></p>');
  }

  function insertTable() {
    const [first, second, third] = strings.tableHeaders;
    insertHtml(`
      <table>
        <thead><tr><th>${escapeHtml(first)}</th><th>${escapeHtml(second)}</th><th>${escapeHtml(third)}</th></tr></thead>
        <tbody>
          <tr><td></td><td></td><td></td></tr>
          <tr><td></td><td></td><td></td></tr>
          <tr><td></td><td></td><td></td></tr>
        </tbody>
      </table>
      <p><br></p>
    `);
  }

  function insertHtml(html: string) {
    host.focus();
    restoreSelection();
    document.execCommand('insertHTML', false, html);
    emitChange();
  }

  function emitChange() {
    const next = serializeChildren(host).trim();
    lastEmitted = next;
    dispatch('change', next);
    saveSelection();
    annotateHeadings();
  }

  function saveSelection() {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    if (!host.contains(range.commonAncestorContainer)) return;
    savedRange = range.cloneRange();
  }

  function restoreSelection() {
    if (!savedRange) return;
    try {
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(savedRange);
    } catch {
      savedRange = null;
    }
  }

  function serializeChildren(parent: Node) {
    const blocks: string[] = [];
    parent.childNodes.forEach((node) => {
      const block = serializeBlock(node).trimEnd();
      if (block) {
        blocks.push(block);
      }
    });
    return blocks.join('\n\n');
  }

  function serializeBlock(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) {
      return escapeMarkdownText(node.textContent ?? '');
    }

    if (!(node instanceof HTMLElement)) return '';

    const original = sourceBlocks.get(node);
    if (original && original.html === node.innerHTML && original.start === node.getAttribute('start')) {
      return original.raw;
    }

    const rawId = node.dataset.rawId;
    if (rawId) {
      return node.dataset.raw ?? rawBlocks.get(rawId) ?? node.textContent ?? '';
    }

    const tag = node.tagName.toLowerCase();
    if (/^h[1-6]$/.test(tag)) {
      return `${'#'.repeat(Number(tag.slice(1)))} ${serializeInlineChildren(node).trim()}`;
    }
    if (tag === 'p') return serializeInlineChildren(node).trim();
    if (tag === 'blockquote') return serializeBlockquote(node);
    if (tag === 'pre') return serializeCodeBlock(node);
    if (tag === 'ul' || tag === 'ol') return serializeList(node, tag === 'ol');
    if (tag === 'table') return serializeTable(node);
    if (tag === 'hr') return '---';
    if (tag === 'div' || tag === 'section' || tag === 'article') return serializeChildren(node);
    return serializeInlineChildren(node).trim();
  }

  function serializeInlineChildren(parent: Node) {
    let result = '';
    parent.childNodes.forEach((node) => {
      result += serializeInlineNode(node);
    });
    return result.replace(/\u00a0/g, ' ');
  }

  function serializeInlineNode(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) {
      return escapeMarkdownText(node.textContent ?? '');
    }
    if (!(node instanceof HTMLElement)) return '';

    const tag = node.tagName.toLowerCase();
    const inner = serializeInlineChildren(node);
    if (tag === 'br') return '  \n';
    if (tag === 'strong' || tag === 'b') return inner ? `**${inner}**` : '';
    if (tag === 'em' || tag === 'i') return inner ? `*${inner}*` : '';
    if (tag === 'del' || tag === 's') return inner ? `~~${inner}~~` : '';
    if (node instanceof HTMLInputElement && node.type === 'checkbox') return node.checked ? '[x]' : '[ ]';
    if (tag === 'code') return inlineCode(node.textContent ?? '');
    if (tag === 'a') {
      const href = node.dataset.sourceHref ?? node.getAttribute('href') ?? '';
      return href ? `[${inner || escapeMarkdownText(href)}](${linkDestination(href, node.title)})` : inner;
    }
    if (tag === 'img') {
      const alt = node.getAttribute('alt') ?? '';
      const src = node.dataset.originalSrc || node.getAttribute('src') || '';
      return src ? `![${escapeMarkdownText(alt)}](${linkDestination(src, node.title)})` : '';
    }
    if (tag === 'ul' || tag === 'ol' || tag === 'table' || tag === 'pre' || tag === 'blockquote') {
      return `\n${serializeBlock(node)}\n`;
    }
    return inner;
  }

  function serializeBlockquote(node: HTMLElement) {
    const content = serializeChildren(node) || serializeInlineChildren(node);
    return content
      .split('\n')
      .map((line) => (line ? `> ${line}` : '>'))
      .join('\n');
  }

  function serializeCodeBlock(node: HTMLElement) {
    const code = node.querySelector('code') ?? node;
    const className = code.getAttribute('class') ?? '';
    const language = className.match(/language-([^\s]+)/)?.[1] ?? '';
    const content = code.textContent ?? '';
    const fence = '`'.repeat(Math.max(3, longestBacktickRun(content) + 1));
    return `${fence}${language}\n${content}${content.endsWith('\n') ? '' : '\n'}${fence}`;
  }

  function serializeList(node: HTMLElement, ordered: boolean) {
    const items = Array.from(node.children).filter(
      (child) => child.tagName.toLowerCase() === 'li'
    ) as HTMLElement[];
    return items
      .map((item, index) => {
        const start = Number.parseInt(node.getAttribute('start') ?? '1', 10);
        const marker = ordered ? `${index + (Number.isFinite(start) ? start : 1)}. ` : '- ';
        const content = serializeListItem(item);
        const lines = content.split('\n');
        return `${marker}${lines[0] ?? ''}${lines
          .slice(1)
          .map((line) => `\n${' '.repeat(marker.length)}${line}`)
          .join('')}`;
      })
      .join('\n');
  }

  function serializeListItem(item: HTMLElement) {
    const parts: string[] = [];
    let inline = '';
    const flushInline = () => {
      if (inline.trim()) parts.push(inline.trim());
      inline = '';
    };

    item.childNodes.forEach((child) => {
      if (
        child instanceof HTMLElement &&
        /^(ul|ol|p|div|blockquote|pre|table|h[1-6])$/.test(child.tagName.toLowerCase())
      ) {
        flushInline();
        parts.push(serializeBlock(child));
      } else {
        inline += serializeInlineNode(child);
      }
    });

    flushInline();
    return parts.join('\n\n');
  }

  function serializeTable(node: HTMLElement) {
    const rows = Array.from(node.querySelectorAll('tr'));
    if (rows.length === 0) return '';

    const table = rows.map((row) =>
      Array.from(row.children).map((cell) => escapeTableCell(serializeInlineChildren(cell).trim()))
    );
    const width = Math.max(...table.map((row) => row.length));
    const header = padRow(table[0] ?? [], width);
    const body = table.slice(1).map((row) => padRow(row, width));
    const separator = Array.from({ length: width }, (_, index) => {
      const align = rows[0].children[index]?.getAttribute('align');
      return align === 'left' ? ':---' : align === 'center' ? ':---:' : align === 'right' ? '---:' : '---';
    });
    return [header, separator, ...body].map((row) => `| ${row.join(' | ')} |`).join('\n');
  }

  function padRow(row: string[], width: number) {
    return [...row, ...Array.from({ length: Math.max(0, width - row.length) }, () => '')];
  }

  function inlineCode(text: string) {
    const clean = text.replace(/\n/g, ' ');
    const fence = '`'.repeat(longestBacktickRun(clean) + 1);
    const padding = /^`|`$/.test(clean) || (/^ .* $/.test(clean) && /\S/.test(clean)) ? ' ' : '';
    return `${fence}${padding}${clean}${padding}${fence}`;
  }

  function longestBacktickRun(value: string) {
    let length = 0;
    for (const match of value.matchAll(/`+/g)) length = Math.max(length, match[0].length);
    return length;
  }

  function linkDestination(url: string, title: string) {
    const escaped = url.replace(/[<>\\\r\n]/g, encodeURIComponent);
    return `<${escaped}>${title ? ` "${title.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"` : ''}`;
  }

  function escapeTableCell(value: string) {
    return value.replace(/\n/g, ' ').replace(/\|/g, '\\|');
  }

  function escapeMarkdownText(text: string) {
    return text
      .replace(/\u00a0/g, ' ')
      .replace(/[\\`*_\[\]<>~&]/g, '\\$&')
      .replace(/^([ \t]*)([#+=\-])/gm, '$1\\$2')
      .replace(/^([ \t]*\d+)([.)])(?=[ \t])/gm, '$1\\$2');
  }

  function escapeHtml(value: string) {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function escapeAttribute(value: string) {
    return escapeHtml(value).replace(/\n/g, '&#10;');
  }

  function annotateHeadings() {
    if (!host) return;
    const headings = host.querySelectorAll('h1,h2,h3,h4,h5,h6');
    headings.forEach((node, index) => {
      const heading = outline[index];
      if (heading) {
        node.setAttribute('data-outline-line', String(heading.line));
      } else {
        node.removeAttribute('data-outline-line');
      }
    });
  }

  function reportSection(event: Event) {
    const y = event instanceof MouseEvent ? event.clientY :
      host.getBoundingClientRect().top + host.clientHeight * 0.25;
    const headings = host.querySelectorAll<HTMLElement>('[data-outline-line]');
    let low = 0, high = headings.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (headings[mid].getBoundingClientRect().top <= y) low = mid + 1;
      else high = mid;
    }
    dispatch('sourceLine', Number(headings[low - 1]?.dataset.outlineLine) || 0);
  }

  export function scrollToLine(line: number) {
    const target = host?.querySelector(`[data-outline-line="${line}"]`);
    target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
</script>

<section class="visual-editor-shell">
  <div class="visual-toolbar" aria-label={strings.toolbar}>
    <select
      title={strings.paragraphStyle}
      aria-label={strings.paragraphStyle}
      on:mousedown={saveSelection}
      on:change={(event) => setBlock(event.currentTarget.value)}
    >
      <option value="p">{strings.paragraph}</option>
      <option value="h1">H1</option>
      <option value="h2">H2</option>
      <option value="h3">H3</option>
      <option value="blockquote">{strings.quote}</option>
      <option value="pre">{strings.codeBlock}</option>
    </select>
    <button
      type="button"
      title={strings.bold}
      aria-label={strings.bold}
      on:mousedown|preventDefault={saveSelection}
      on:click={() => runCommand('bold')}>B</button
    >
    <button
      type="button"
      title={strings.italic}
      aria-label={strings.italic}
      on:mousedown|preventDefault={saveSelection}
      on:click={() => runCommand('italic')}><i>I</i></button
    >
    <button
      type="button"
      title={strings.link}
      aria-label={strings.link}
      on:mousedown|preventDefault={saveSelection}
      on:click={insertLink}>{strings.link}</button
    >
    <button
      type="button"
      title={strings.unorderedList}
      aria-label={strings.unorderedList}
      on:mousedown|preventDefault={saveSelection}
      on:click={() => runCommand('insertUnorderedList')}>{strings.bulletList}</button
    >
    <button
      type="button"
      title={strings.orderedList}
      aria-label={strings.orderedList}
      on:mousedown|preventDefault={saveSelection}
      on:click={() => runCommand('insertOrderedList')}>{strings.numberList}</button
    >
    <button
      type="button"
      title={strings.insertCodeBlock}
      aria-label={strings.insertCodeBlock}
      on:mousedown|preventDefault={saveSelection}
      on:click={insertCodeBlock}>{strings.code}</button
    >
    <button
      type="button"
      title={strings.insertRule}
      aria-label={strings.insertRule}
      on:mousedown|preventDefault={saveSelection}
      on:click={insertRule}>{strings.rule}</button
    >
    <button
      type="button"
      title={strings.insertTable}
      aria-label={strings.insertTable}
      on:mousedown|preventDefault={saveSelection}
      on:click={insertTable}>{strings.table}</button
    >
  </div>

  <article
    bind:this={host}
    class="visual-editor"
    contenteditable="true"
    spellcheck="false"
    on:input={emitChange}
    on:keyup={saveSelection}
    on:mouseup={saveSelection}
    on:focus={saveSelection}
  ></article>
</section>
