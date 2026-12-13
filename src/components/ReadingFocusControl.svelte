<script lang="ts">
  import { Check, Highlighter, RotateCcw } from 'lucide-svelte';
  import { text, type Language } from '../i18n';
  import { defaultReadingFocus, focusColors, focusModes, saveReadingFocus, type ReadingFocus } from '../readingFocus';

  export let value: ReadingFocus;
  export let language: Language = 'zh';
  export let inline = false;

  const colors = Object.keys(focusColors) as ReadingFocus['color'][];
  let host: HTMLDivElement;
  let trigger: HTMLButtonElement;
  let open = false;
  let top = 0;
  let right = 0;
  $: label = text[language].labels.readingFocus;
  $: t = text[language].focus;
  $: enabled = value.mode !== 'off';

  function change(patch: Partial<ReadingFocus>) {
    value = { ...value, ...patch };
    saveReadingFocus(value);
  }

  function toggle() {
    const rect = trigger.getBoundingClientRect();
    top = Math.min(rect.bottom + 6, Math.max(8, window.innerHeight - 280));
    right = Math.max(8, Math.min(window.innerWidth - rect.right, window.innerWidth - 332));
    open = !open;
  }

  function closeOutside(event: Event) {
    if (open && !host.contains(event.target as Node)) open = false;
  }

  function onKey(event: KeyboardEvent) {
    if (!open || event.key !== 'Escape') return;
    open = false;
    trigger.focus();
  }
</script>

<svelte:window on:pointerdown={closeOutside} on:focusin={closeOutside} on:keydown={onKey} on:resize={() => (open = false)} />

<div class="focus-control" class:inline bind:this={host} style:--focus-color={focusColors[value.color]}>
  {#if !inline}
    <button
      type="button"
      class="focus-trigger"
      class:enabled
      class:active={open}
      bind:this={trigger}
      title={label + ' · ' + t.modes[value.mode]}
      aria-label={label}
      aria-expanded={open}
      on:click={toggle}
    ><Highlighter size={17} /></button>
  {/if}
  {#if inline || open}
    <div class="focus-controls" class:popup={!inline} role="group" aria-label={label}
      style:top={top + 'px'} style:right={right + 'px'}>
      <div class="focus-row">
        <strong>{label}</strong>
        <button class="reset" type="button" title={t.reset} aria-label={t.reset}
          on:click={() => change(defaultReadingFocus)}><RotateCcw size={14} /></button>
      </div>
      <div class="focus-modes">
        {#each focusModes as mode}
          <button type="button" aria-pressed={value.mode === mode} on:click={() => change({ mode })}>
            {t.modes[mode]}
          </button>
        {/each}
      </div>
      {#if value.mode === 'scroll'}
        <label class="focus-row">
          <span>{t.position}</span>
          <input type="range" min="15" max="75" step="5" value={value.position}
            aria-label={t.position} on:input={(event) => change({ position: event.currentTarget.valueAsNumber })} />
          <span class="percent">{value.position}%</span>
        </label>
      {/if}
      <div class="focus-row">
        <span>{t.color}</span>
        <div class="swatches">
          {#each colors as color}
            <button type="button" aria-pressed={value.color === color}
              aria-label={t.colors[color]} title={t.colors[color]} disabled={!enabled}
              style:--swatch={focusColors[color]} on:click={() => change({ color })}>
              {#if value.color === color}<Check size={14} strokeWidth={3} />{/if}
            </button>
          {/each}
        </div>
      </div>
      <label class="focus-row">
        <span>{t.intensity}</span>
        <input type="range" min="5" max="35" step="1" value={value.intensity}
          aria-label={t.intensity} disabled={!enabled || value.markerOnly}
          on:input={(event) => change({ intensity: event.currentTarget.valueAsNumber })} />
        <span class="percent">{value.intensity}%</span>
      </label>
      <label class="focus-row marker">
        <input type="checkbox" checked={value.markerOnly} disabled={!enabled}
          on:change={(event) => change({ markerOnly: event.currentTarget.checked })} />
        {t.markerOnly}
      </label>
    </div>
  {/if}
</div>

<style>
  .focus-control:not(.inline) { display: flex; }
  .focus-control.inline { margin: 14px 0; }
  .focus-control .focus-trigger {
    display: inline-grid;
    place-items: center;
    width: 36px;
    height: 32px;
    position: relative;
    padding: 0;
    color: var(--muted);
  }
  .focus-trigger.enabled { color: var(--panel-text); }
  .focus-trigger.enabled::after {
    content: '';
    position: absolute;
    bottom: 3px;
    width: 17px;
    height: 3px;
    border-radius: 2px;
    background: var(--focus-color);
  }
  .focus-controls {
    display: grid;
    gap: 12px;
    color: var(--panel-text);
    font-size: 12px;
  }
  .focus-controls.popup {
    position: fixed;
    z-index: 90;
    width: min(324px, calc(100vw - 16px));
    max-height: calc(100dvh - 16px);
    overflow: auto;
    padding: 14px 16px;
    background: var(--panel-bg);
    border: 1px solid var(--border);
    border-radius: 8px;
    box-shadow: 0 10px 28px #0002;
  }
  .focus-controls .focus-row {
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    margin: 0;
  }
  .focus-row strong { font-size: 13px; }
  .focus-row.marker { justify-content: flex-start; }
  .focus-controls button {
    display: grid;
    place-items: center;
    min-height: 24px;
    padding: 0;
    background: transparent;
    color: var(--panel-muted);
    font: inherit;
    border: 0;
    border-radius: 5px;
  }
  .focus-controls .reset { width: 24px; }
  .focus-modes {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(42px, 0.7fr);
    padding: 3px;
    gap: 2px;
    border-radius: 7px;
    background: var(--segmented-bg);
  }
  .focus-modes button { min-height: 28px; white-space: normal; }
  .focus-modes button[aria-pressed='true'] {
    color: var(--selected-text);
    background: var(--active-bg);
    font-weight: 600;
    box-shadow: 0 1px 3px #0002;
  }
  .swatches { display: flex; gap: 9px; }
  .swatches button, .swatches button:hover:not(:disabled) {
    width: 22px;
    min-height: 22px;
    height: 22px;
    border-radius: 50%;
    background: var(--swatch);
    color: white;
  }
  .swatches button[aria-pressed='true'] {
    box-shadow: 0 0 0 2px var(--panel-bg), 0 0 0 3px var(--swatch);
  }
  .focus-row input { accent-color: var(--focus-color); margin: 0; padding: 0; }
  input[type='range'] { flex: 1; min-width: 50px; max-width: 230px; }
  .percent { width: 32px; text-align: right; font-variant-numeric: tabular-nums; }
  @media print { .focus-control { display: none; } }
</style>
