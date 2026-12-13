<script lang="ts">
  import { Check, RotateCcw } from 'lucide-svelte';
  import type { AppTheme } from '../types';
  import { fonts, defaultTypography, saveTypography, type Typography } from '../typography';
  export let themes: AppTheme[];
  export let selectedTheme: AppTheme;
  export let setTheme: (id: string) => void;
  export let typography: Typography;
  export let leading: number;
  export let onLeading: ((next: number) => void) | undefined;
  const families = ['chinese', 'latin', 'mono'] as const;
  const names = { chinese: '中文字体', latin: '西文字体', mono: '源码字体', size: '正文字号', sourceSize: '源码字号' };
  const sizes = ['size', 'sourceSize'] as const;
  function change(patch: Partial<Typography>) {
    typography = { ...typography, ...patch };
    saveTypography(typography);
  }
  function reset() {
    change(defaultTypography);
    onLeading?.(defaultTypography.leading);
  }
</script>

<div class="appearance">
  <div class="theme-caption"><span>主题</span><strong>{selectedTheme.name}</strong></div>
  <div class="theme-options" role="group" aria-label="主题">
    {#each themes as theme}
      <button type="button" title={theme.name} aria-label={theme.name} aria-pressed={theme.id === selectedTheme.id}
        style:--paper={theme.tokens.contentBg} style:--accent={theme.tokens.primary}
        on:click={() => setTheme(theme.id)}>
        {#if theme.id === selectedTheme.id}<Check size={13} strokeWidth={3} />{/if}
      </button>
    {/each}
  </div>
  <div class="type-caption"><strong>排版</strong><button title="恢复默认排版" aria-label="恢复默认排版" on:click={reset}><RotateCcw size={14} /></button></div>
  <div class="type-fields">
    {#each families as family}
      <label>{names[family]}
        <select value={typography[family]} on:change={(event) => change({ [family]: event.currentTarget.value })}>
          {#each fonts[family] as name}<option value={name}>{name}</option>{/each}
        </select>
      </label>
    {/each}
    {#each sizes as size}
      <label><span>{names[size]}<output>{typography[size]} px</output></span>
        <input type="range" min="12" max="24" step="1" value={typography[size]}
          on:input={(event) => change({ [size]: event.currentTarget.valueAsNumber })} />
      </label>
    {/each}
    <label><span>行间距<output>{leading.toFixed(2)}</output></span>
      <input type="range" min="1.45" max="2" step="0.05" value={leading}
        on:input={(event) => onLeading ? onLeading(event.currentTarget.valueAsNumber) : change({ leading: event.currentTarget.valueAsNumber })} />
    </label>
  </div>
</div>

<style>
  .appearance { font-size: 12px; }
  .theme-caption, .type-caption, .type-fields span { display: flex; justify-content: space-between; align-items: center; }
  .type-caption { margin-top: 14px; }
  .type-caption button { border: 0; background: transparent; color: var(--muted); }
  .type-fields { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 14px; }
  .type-fields label { min-width: 0; margin: 0; }
  .type-fields select { text-overflow: ellipsis; }
  .type-fields input { accent-color: var(--primary); margin: 0; padding: 0; }
  output { color: var(--primary); font-variant-numeric: tabular-nums; }
  .theme-options { display: flex; flex-wrap: wrap; gap: 10px; padding: 10px 1px 0; }
  .theme-options button {
    width: 31px; height: 31px; padding: 0; border-radius: 50%; color: var(--accent);
    background: var(--paper); border: 1px solid var(--border); box-shadow: inset 0 -7px var(--accent);
  }
  .theme-options button:hover:not(:disabled) { background: var(--paper); }
  .theme-options button[aria-pressed='true'] { outline: 2px solid var(--primary); outline-offset: 2px; }
</style>
