<script lang="ts">
  import { onMount } from 'svelte';
  import { ChevronDown, ChevronUp, Replace, Search, X } from 'lucide-svelte';
  export let host: HTMLElement;
  export let query = '';
  export let onClose: () => void;
  export let onReplace: () => void;
  let input: HTMLInputElement;
  let matches: Range[] = [];
  let index = 0;
  let timer: ReturnType<typeof setTimeout>;

  function clear() {
    globalThis.CSS?.highlights?.delete('md-find');
    globalThis.CSS?.highlights?.delete('md-current');
  }
  function go(step: number) {
    if (!matches.length) return;
    index = (index + step + matches.length) % matches.length;
    const range = matches[index];
    if (globalThis.CSS?.highlights) CSS.highlights.set('md-current', new Highlight(range));
    else {
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    const pane = range.startContainer.parentElement?.closest<HTMLElement>('.markdown-preview,.visual-editor');
    if (pane && range.getBoundingClientRect) {
      pane.scrollTop += range.getBoundingClientRect().top - pane.getBoundingClientRect().top - pane.clientHeight / 3;
    }
  }
  function scan() {
    clear();
    index = 0;
    matches = [];
    const pane = host.querySelector('.markdown-preview,.visual-editor');
    if (!pane || !query) return;
    const walker = document.createTreeWalker(pane, NodeFilter.SHOW_TEXT);
    const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu');
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.parentElement?.closest('button, [aria-hidden="true"], .markdown-code-toolbar')) continue;
      for (const match of (node.textContent ?? '').matchAll(pattern)) {
        const range = document.createRange();
        range.setStart(node, match.index!);
        range.setEnd(node, match.index! + match[0].length);
        matches.push(range);
      }
    }
    if (globalThis.CSS?.highlights) {
      const marks = new Highlight();
      for (const match of matches) marks.add(match);
      CSS.highlights.set('md-find', marks);
    }
    go(0);
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(scan, 100);
  }
  onMount(() => {
    input.focus();
    input.select();
    scan();
    const observer = new MutationObserver(schedule);
    observer.observe(host, { childList: true, characterData: true, subtree: true });
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      clear();
    };
  });
</script>

<div role="search" class="document-find">
  <Search size={15} />
  <input bind:this={input} bind:value={query} on:input={schedule} aria-label="查找正文" placeholder="查找正文"
    on:keydown={(e) => { if (e.key === 'Enter') go(e.shiftKey ? -1 : 1); }} />
  <span aria-live="polite">{matches.length ? index + 1 : 0} / {matches.length}</span>
  <button title="上一处" aria-label="上一处" disabled={!matches.length} on:click={() => go(-1)}><ChevronUp size={16} /></button>
  <button title="下一处" aria-label="下一处" disabled={!matches.length} on:click={() => go(1)}><ChevronDown size={16} /></button>
  <button title="在源码中替换" aria-label="在源码中替换" on:click={onReplace}><Replace size={16} /></button>
  <button title="关闭查找" aria-label="关闭查找" on:click={onClose}><X size={15} /></button>
</div>

<style>
  .document-find {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 5px 12px;
    color: var(--panel-muted);
    background: var(--panel-bg);
    border-bottom: 1px solid var(--border);
  }
  input { min-width: 0; flex: 1; font: inherit; color: var(--app-text); background: transparent; border: 0; outline: none; padding: 5px; }
  span { font-variant-numeric: tabular-nums; font-size: 12px; padding: 0 6px; }
  button { border: 0; background: transparent; width: 30px; }
  @media print { .document-find { display: none; } }
</style>
