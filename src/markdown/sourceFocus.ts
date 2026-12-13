import { StateEffect, type Text } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import type { ReadingFocus } from '../readingFocus';

const lineMark = Decoration.line({ class: 'cm-reading-paragraph' });
const moveFocus = StateEffect.define<number | null>();
export const configureFocus = StateEffect.define<Pick<ReadingFocus, 'mode' | 'position'>>();

// CodeMirror lines are logical source lines, independent of visual wrapping.
function paragraph(doc: Text, pos: number) {
  const line = doc.lineAt(pos);
  if (!line.text.trim()) return null;
  let first = line.number;
  let last = first;
  while (first > 1 && doc.line(first - 1).text.trim()) first--;
  while (last < doc.lines && doc.line(last + 1).text.trim()) last++;
  return { from: doc.line(first).from, to: doc.line(last).to };
}

class SourceFocus {
  decorations = Decoration.none;
  mode: ReadingFocus['mode'] = 'off';
  position = 25;
  anchor: number | null = null;
  range: ReturnType<typeof paragraph> = null;

  update(update: ViewUpdate) {
    const { doc, selection } = update.state;
    let next = this.anchor;
    if (update.docChanged && next !== null) next = update.changes.mapPos(next);
    if (this.mode === 'scroll' && (update.docChanged || update.selectionSet)) {
      next = selection.main.head;
    }
    for (const transaction of update.transactions) {
      for (const effect of transaction.effects) {
        if (effect.is(moveFocus)) next = effect.value;
        if (effect.is(configureFocus)) {
          const moved = this.position !== effect.value.position;
          this.position = effect.value.position;
          this.mode = effect.value.mode;
          next = this.mode === 'scroll' ? selection.main.head : null;
          if (moved && this.mode === 'scroll') this.onScroll(update.view);
        }
      }
    }
    if (next === this.anchor && !update.docChanged) return;
    this.anchor = next;
    if (!update.docChanged && this.contains(next)) return;
    this.range = next === null ? null : paragraph(doc, next);
    if (!this.range) {
      this.decorations = Decoration.none;
      return;
    }
    const lines = [];
    for (let pos = this.range.from; pos <= this.range.to; pos = doc.lineAt(pos).to + 1) {
      lines.push(lineMark.range(pos));
    }
    this.decorations = Decoration.set(lines);
  }

  contains(pos: number | null) {
    return pos !== null && this.range && pos >= this.range.from && pos <= this.range.to;
  }

  move(view: EditorView, pos: number | null) {
    if (pos === this.anchor || this.contains(pos)) return;
    view.dispatch({ effects: moveFocus.of(pos) });
  }

  onScroll(view: EditorView) {
    if (this.mode !== 'scroll') return;
    view.requestMeasure({
      key: this,
      read: (editor) => {
        const pane = editor.scrollDOM;
        const y = pane.getBoundingClientRect().top - editor.documentTop + pane.clientHeight * this.position / 100;
        return editor.lineBlockAtHeight(y).from;
      },
      write: (pos, editor) => {
        // CodeMirror does not accept transactions during its measurement pass.
        queueMicrotask(() => {
          if (this.mode === 'scroll' && editor.plugin(sourceFocus) === this) this.move(editor, pos);
        });
      }
    });
  }
}

function eventLine(event: MouseEvent, view: EditorView) {
  const line = event.target instanceof Element ? event.target.closest('.cm-line') : null;
  return line ? view.posAtDOM(line) : null;
}

export const sourceFocus = ViewPlugin.fromClass(SourceFocus, {
  decorations: (plugin) => plugin.decorations,
  eventHandlers: {
    scroll(_event, view) {
      this.onScroll(view);
    },
    mouseover(event, view) {
      if (this.mode === 'hover' && !event.buttons) this.move(view, eventLine(event, view));
    },
    mouseleave(_event, view) {
      if (this.mode === 'hover') this.move(view, null);
    },
    click(event, view) {
      if (this.mode !== 'click' || event.button !== 0 || !view.state.selection.main.empty) return;
      const pos = eventLine(event, view);
      this.move(view, this.contains(pos) ? null : pos);
    }
  }
});
