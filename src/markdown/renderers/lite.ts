import { marked } from 'marked';
import type { MarkdownRenderContext, MarkdownRenderResult } from './shared';
import { postProcessMarkdownHtml } from './shared';
import { paragraphIds } from '../../readingFocus';

marked.setOptions({
  gfm: true,
  breaks: false
});

export async function renderLiteMarkdown(source: string, context: MarkdownRenderContext): Promise<MarkdownRenderResult> {
  const remaining = [...context.headings];
  const renderer = new marked.Renderer();
  renderer.heading = function ({ tokens, depth }) {
    const html = this.parser.parseInline(tokens);
    const template = document.createElement('template');
    template.innerHTML = html;
    template.content.querySelectorAll('img').forEach((image) => image.replaceWith(image.alt));
    const text = template.content.textContent?.replace(/\s+/g, ' ').trim();
    const index = remaining.findIndex((heading) =>
      heading.level === depth && heading.text.replace(/\s+/g, ' ').trim() === text
    );
    const heading = index < 0 ? undefined : remaining.splice(index, 1)[0];
    const position = heading ? ` data-outline-line="${heading.line}"` : '';
    return `<h${depth}${position}>${html}</h${depth}>\n`;
  };
  const normalized = source.replace(/\r\n?/g, '\n');
  const tokens = marked.lexer(normalized);
  const template = document.createElement('template');
  template.innerHTML = marked.parser(tokens, { renderer });
  const blocks = tokens.filter((token) => token.type !== 'space' && token.type !== 'def');
  // Raw HTML may emit several elements. Avoid guessing their source positions.
  if (blocks.length === template.content.children.length) {
    const ids = paragraphIds(normalized.split('\n'));
    let offset = 0;
    let line = 0;
    function assign(element: Element, raw: string) {
      const start = normalized.indexOf(raw, offset);
      if (start < 0) return;
      for (; offset < start; offset++) if (normalized[offset] === '\n') line++;
      element.setAttribute('data-source-paragraph', String(ids[line]));
      for (const char of raw) if (char === '\n') line++;
      offset += raw.length;
    }
    blocks.forEach((token, index) => {
      const element = template.content.children[index];
      if (token.type === 'list' && token.items.length === element.children.length) {
        for (let i = 0; i < token.items.length; i++) assign(element.children[i], token.items[i].raw);
      } else {
        assign(element, token.raw);
      }
    });
  }
  return {
    html: postProcessMarkdownHtml(template, context),
    status: 'Lite Markdown'
  };
}
