import DOMPurify from 'dompurify';
import { toImageAssetSrc } from '../../fileAssets';
import { prepareDocumentLinks } from '../links';
import type { Heading, LinkValidationRequest } from '../../types';

const SAFE_EXTRA_TAGS = [
  'button',
  'details',
  'summary',
  'input',
  'mark',
  'ins',
  'sub',
  'sup',
  'kbd',
  'dl',
  'dt',
  'dd',
  'nav',
  'section'
];
const SAFE_BASE_ATTRIBUTES = [
  'align',
  'class',
  'data-local-file',
  'data-outline-line',
  'id',
  'name',
  'target',
  'title',
  'style'
];

export type MarkdownRenderContext = {
  headings: Heading[];
  markdownPath: string;
  linkTargets?: LinkValidationRequest[];
};

export type MarkdownRenderResult = {
  html: string;
  status: string;
  linkTargets?: LinkValidationRequest[];
};

export function postProcessMarkdownHtml(
  raw: string | HTMLTemplateElement,
  context: MarkdownRenderContext,
  extraAllowedAttrs: string[] = []
) {
  const template = typeof raw === 'string' ? document.createElement('template') : raw;
  if (typeof raw === 'string') template.innerHTML = raw;

  const images = template.content.querySelectorAll('img');
  images.forEach((node) => {
    const source = node.getAttribute('src');
    if (source) {
      context.linkTargets?.push({ href: source, kind: 'image' });
      node.setAttribute('data-source-src', source);
    }
    const nextSource = toImageAssetSrc(source, context.markdownPath);
    if (nextSource) {
      node.setAttribute('src', nextSource);
    }
  });

  prepareDocumentLinks(template.content, context.markdownPath, { targets: context.linkTargets });

  const renderedHeadings = template.content.querySelectorAll('h1,h2,h3,h4,h5,h6');
  const usedIds = new Set(context.headings.map((heading) => heading.anchor));
  const headingsByLine = new Map(context.headings.map((heading) => [heading.line, heading]));
  const slugCounts = new Map<string, number>();
  renderedHeadings.forEach((node, index) => {
    const heading = headingsByLine.get(Number(node.getAttribute('data-outline-line')));
    if (!heading) return;
    node.setAttribute('id', stableHeadingId(heading, index));
    node.setAttribute('data-outline-line', String(heading.line));
    for (const id of headingAliases(heading, index, slugCounts)) {
      if (usedIds.has(id)) continue;
      usedIds.add(id);
      const alias = document.createElement('span');
      alias.id = id;
      alias.setAttribute('aria-hidden', 'true');
      node.prepend(alias);
    }
  });

  return DOMPurify.sanitize(template.innerHTML, {
    FORBID_TAGS: ['form'],
    FORBID_ATTR: ['action', 'formaction', 'form', 'formtarget'],
    ADD_TAGS: SAFE_EXTRA_TAGS,
    ADD_ATTR: [
      ...SAFE_BASE_ATTRIBUTES,
      'data-local-anchor',
      'data-source-href',
      'data-source-src',
      ...extraAllowedAttrs
    ],
    ADD_URI_SAFE_ATTR: ['src'],
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel|data|blob|asset):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i
  });
}

export function headingAliases(heading: Heading, index: number, counts: Map<string, number>) {
  const base = slugHeading(heading.text, index).replace(/^heading-/, '');
  const count = counts.get(base) || 0;
  counts.set(base, count + 1);
  const slug = count ? `${base}-${count}` : base;
  return [slug, `heading-${slug}`];
}

function stableHeadingId(heading: Heading, index: number) {
  return heading.anchor || slugHeading(heading.text, index);
}

function slugHeading(text: string, index: number) {
  const slug = text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return slug ? `heading-${slug}` : `heading-${index + 1}`;
}
