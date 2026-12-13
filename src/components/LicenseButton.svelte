<script lang="ts">
  import { X } from 'lucide-svelte';
  import licenseText from '../../LICENSE?raw';
  import { text, type Language } from '../i18n';

  export let language: Language = 'zh';
  let dialog: HTMLDialogElement;
  $: title = 'MIT ' + text[language].about.license;
</script>

<button
  type="button"
  class="license-link"
  aria-haspopup="dialog"
  aria-label={title}
  {title}
  on:click={() => dialog.showModal()}>MIT</button
>
<dialog bind:this={dialog} aria-label={title}>
  <header>
    <strong>md-view · {title}</strong>
    <button
      type="button"
      aria-label={language === 'zh' ? '关闭' : 'Close'}
      on:click={() => dialog.close()}><X size={18} /></button
    >
  </header>
  <pre lang="en">{licenseText.trim()}</pre>
</dialog>

<style>
  .license-link {
    min-height: 20px;
    padding: 0 2px;
    border: 0;
    border-radius: 0;
    background: transparent;
    color: var(--primary);
    font-weight: 600;
    text-underline-offset: 3px;
  }
  .license-link:hover {
    text-decoration: underline;
  }
  dialog {
    width: min(650px, calc(100% - 32px));
    max-height: 85vh;
    padding: 0;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--panel-bg);
    color: var(--panel-text);
    font-size: 14px;
    white-space: normal;
    user-select: text;
  }
  dialog::backdrop {
    background: #10201c66;
  }
  header {
    position: sticky;
    top: 0;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 18px;
    background: var(--panel-bg);
    border-bottom: 1px solid var(--border);
  }
  header button {
    display: grid;
    place-items: center;
    width: 32px;
    padding: 0;
    border: 0;
    background: transparent;
  }
  pre {
    margin: 0;
    padding: 18px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font-size: 13px;
    line-height: 1.6;
  }
</style>
