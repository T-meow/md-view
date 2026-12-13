import { expect, it } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { EditorView } from '@codemirror/view';
import type { EditorState } from '@codemirror/state';
import { undo } from '@codemirror/commands';
import SessionEditor from './fixtures/SessionEditor.svelte';
import { configureFocus } from '../src/markdown/sourceFocus';

it('highlights complete source paragraphs and skips empty or whitespace-only lines', async () => {
  const target = document.createElement('div');
  document.body.append(target);
  const value = 'One line with spaces\ncontinued\n \t \n| A | B |\n| - | - |\n| 1 | 2 |\n| 3 | 4 |\n\n## Next';
  const app = mount(SessionEditor, { target, props: { value, onSnapshot: () => {} } });
  await tick();
  const view = EditorView.findFromDOM(target.querySelector('.cm-editor')!)!;
  const active = () => [...target.querySelectorAll('.cm-reading-paragraph')].map((el) => el.textContent);
  const select = (line: number) => view.dispatch({ selection: { anchor: view.state.doc.line(line).from } });
  select(2);
  expect(active()).toEqual(['One line with spaces', 'continued']);
  select(3);
  expect(active()).toEqual([]);
  select(6);
  expect(active()).toEqual(value.split('\n').slice(3, 7));
  select(8);
  expect(active()).toEqual([]);
  select(9);
  expect(active()).toEqual(['## Next']);
  view.dispatch({ effects: configureFocus.of({ mode: 'off', position: 25 }) });
  expect(active()).toEqual([]);
  await unmount(app);
  target.remove();
});

it('restores real CodeMirror undo history and selection when a tab remounts', async () => {
  const target = document.createElement('div');
  document.body.append(target);
  let snapshot: EditorState | null = null;
  let app = mount(SessionEditor, {
    target,
    props: { value: 'original', onSnapshot: (state) => (snapshot = state) }
  });
  await tick();
  let view = EditorView.findFromDOM(target.querySelector('.cm-editor')!)!;
  view.dispatch({
    changes: { from: 0, to: view.state.doc.length, insert: 'first tab edit' },
    selection: { anchor: 4 }
  });
  await tick();
  await unmount(app);
  expect(snapshot).not.toBeNull();
  app = mount(SessionEditor, {
    target,
    props: { value: 'first tab edit', savedState: snapshot, onSnapshot: (state) => (snapshot = state) }
  });
  await tick();
  view = EditorView.findFromDOM(target.querySelector('.cm-editor')!)!;
  expect(view.state.selection.main.anchor).toBe(4);
  expect(undo(view)).toBe(true);
  expect(view.state.doc.toString()).toBe('original');
  await unmount(app);
  target.remove();
});
