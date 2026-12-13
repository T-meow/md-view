<script lang="ts">
  import { createEventDispatcher, tick } from 'svelte';
  import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Search, X } from 'lucide-svelte';
  import type { AppText } from '../i18n';
  import type { Heading } from '../types';
  import { headingAt } from '../state/reading';

  export let headings: Heading[] = [];
  export let strings: AppText['panels'];
  export let activeLine = 0;
  export let filter = '';

  const dispatch = createEventDispatcher<{ jump: Heading }>();

  let collapsed = new Set<string>();
  let list: HTMLDivElement;
  $: branches = headings.filter((item, i) => headings[i + 1]?.level > item.level);
  $: rows = buildRows(headings, filter.trim().toLowerCase(), collapsed);
  $: visible = rows.map((row) => row.heading);
  $: current = filter.trim() ? activeLine : headingAt(visible, activeLine);
  $: if (current && list) void reveal(current);

  function buildRows(all: Heading[], query: string, closed: Set<string>) {
    const rows: { heading: Heading; depth: number; branch: boolean }[] = [];
    const parents: Heading[] = [];
    all.forEach((heading, i) => {
      while (parents.length && parents[parents.length - 1].level >= heading.level) parents.pop();
      const branch = all[i + 1]?.level > heading.level;
      if (query ? heading.text.toLowerCase().includes(query) : !parents.some((h) => closed.has(h.anchor))) {
        rows.push({ heading, depth: query ? 0 : parents.length, branch: !query && branch });
      }
      if (branch) parents.push(heading);
    });
    return rows;
  }
  function toggle(key: string) {
    if (collapsed.has(key)) collapsed.delete(key);
    else collapsed.add(key);
    collapsed = new Set(collapsed);
  }
  async function reveal(line: number) {
    await tick();
    const item = list?.querySelector<HTMLElement>(`[data-line="${line}"]`);
    item?.scrollIntoView?.({ block: 'nearest' });
  }
</script>

<div class="outline-panel">
  {#if headings.length === 0}
    <p class="empty-note">{strings.emptyTitle}</p>
  {:else}
    <div class="outline-tools">
      <label><Search size={14} /><input bind:value={filter} placeholder="筛选标题" aria-label="筛选标题" /></label>
      {#if filter}
        <button title="清除筛选" aria-label="清除筛选" on:click={() => (filter = '')}><X size={14} /></button>
      {:else if branches.length}
        <button title={collapsed.size ? '全部展开' : '全部折叠'} aria-label={collapsed.size ? '全部展开' : '全部折叠'}
          on:click={() => (collapsed = collapsed.size ? new Set() : new Set(branches.map((h) => h.anchor)))}>
          {#if collapsed.size}<ChevronsUpDown size={15} />{:else}<ChevronsDownUp size={15} />{/if}
        </button>
      {/if}
    </div>
    <div class="outline-scroll" bind:this={list}>
      {#each rows as { heading, depth, branch } (heading.line)}
        <div class="outline-row" class:active={current === heading.line} data-line={heading.line}
          class:top={depth === 0} style:--depth={depth}>
          {#if branch}
            <button class="outline-toggle" aria-expanded={!collapsed.has(heading.anchor)}
              aria-label={heading.text + (collapsed.has(heading.anchor) ? ' 展开' : ' 折叠')}
              title={collapsed.has(heading.anchor) ? '展开' : '折叠'} on:click={() => toggle(heading.anchor)}>
              <ChevronRight size={13} />
            </button>
          {:else}<span class="outline-spacer"></span>{/if}
          <button class="outline-item" aria-current={current === heading.line ? 'location' : undefined}
            title={`${heading.text} · ${strings.linePrefix} ${heading.line}${strings.lineSuffix ? ' ' + strings.lineSuffix : ''}`}
            on:click={() => dispatch('jump', heading)}><span>{heading.text}</span></button>
        </div>
      {:else}
        <p class="empty-note">没有匹配的标题</p>
      {/each}
    </div>
  {/if}
</div>
