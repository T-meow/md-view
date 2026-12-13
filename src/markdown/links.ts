import { resolveLocalPath } from '../fileAssets';
import { openExternalUrl } from '../runtime';
import type { LinkValidationRequest } from '../types';

export type LocalLink = { path: string; anchor?: string };

export function decodeAnchor(anchor: string) {
  try {
    return decodeURIComponent(anchor);
  } catch {
    return anchor;
  }
}

// Never provide a base URL: a relative path must not inherit the WebView's origin.
function externalUrl(href: string): string | undefined {
  const url = href.startsWith('//') ? 'https:' + href : href;
  if (!/^(?:https?:\/\/[^/\\?#\s]|(?:mailto|tel):.)/i.test(url)) return;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'mailto:' || parsed.protocol === 'tel:') {
      return parsed.pathname ? url : undefined;
    }
    const host = parsed.hostname.replace(/\.+$/, '');
    if (/^(?:tauri|asset|ipc)\.localhost$/.test(host)) return;
    if (parsed.port === '1420' && ['localhost', '127.0.0.1', '[::1]'].includes(host)) return;
    return url;
  } catch {
    return;
  }
}

function documentLink(href: string, markdownPath: string) {
  if (!href || /[\u0000-\u001f\u007f]/.test(href)) return;
  if (href.startsWith('#')) return { kind: 'anchor' as const, anchor: href.slice(1) };
  const url = externalUrl(href);
  if (url) return { kind: 'external' as const, url };
  if (/^(?:\/\/|\?|[a-z][a-z\d+.-]*:)/i.test(href) && !/^(?:file:\/\/|[a-z]:[\\/])/i.test(href)) return;
  const path = resolveLocalPath(href, markdownPath);
  const anchor = href.split('#').slice(1).join('#') || undefined;
  return { kind: 'file' as const, target: { path, anchor } };
}

export function followDocumentLink(
  node: Element,
  markdownPath: string,
  handlers: {
    openFile: (target: LocalLink) => void;
    scroll: (anchor: string) => void;
    error: (cause: unknown) => void;
  }
) {
  const href = node.getAttribute('data-source-href') ?? node.getAttribute('href') ?? '';
  const link = documentLink(href.trim(), markdownPath);
  if (link?.kind === 'external') void openExternalUrl(link.url).catch(handlers.error);
  else if (link?.kind === 'anchor') handlers.scroll(link.anchor);
  else if (link?.target.path) handlers.openFile(link.target);
}

export function prepareDocumentLinks(
  root: DocumentFragment,
  markdownPath: string,
  { targets, editing = false }: { targets?: LinkValidationRequest[]; editing?: boolean }
) {
  for (const node of root.querySelectorAll('a, area')) {
    const href = (node.getAttribute('href') ?? node.getAttribute('xlink:href') ?? '').trim();
    // Source HTML must not be able to supply its own application routing metadata.
    for (const name of [
      'xlink:href', 'data-source-href', 'data-local-file', 'data-local-anchor', 'target', 'ping', 'download'
    ]) {
      node.removeAttribute(name);
    }
    const link = documentLink(href, markdownPath);
    if (link?.kind === 'external') {
      node.setAttribute('href', link.url);
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer');
      if (editing && href !== link.url) node.setAttribute('data-source-href', href);
      targets?.push({ href: link.url, kind: 'link' });
      continue;
    }

    // Even a placeholder "#" becomes a localhost URL in the native context menu.
    node.removeAttribute('href');
    if (!link) {
      // Keep disabled web destinations intact when editing the surrounding text.
      if (editing && /^(?:https?:|\/\/|\?)/i.test(href)) node.setAttribute('data-source-href', href);
      continue;
    }
    targets?.push({ href, kind: 'link' });
    node.setAttribute('data-source-href', href);
    if (link.kind === 'anchor') node.setAttribute('data-local-anchor', link.anchor);
    else node.setAttribute('data-local-file', link.target.path);
    if (!editing && (link.kind === 'anchor' || link.target.path)) {
      node.setAttribute('role', 'link');
      node.setAttribute('tabindex', '0');
    }
  }
}
