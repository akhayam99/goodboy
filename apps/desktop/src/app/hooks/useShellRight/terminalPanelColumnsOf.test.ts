import { describe, expect, it } from 'vitest';
import type { DockGridCell } from '@goodboy/ui';
import type { TerminalPanel } from '../../../store/slices/drawer/terminalPanels/terminalPanelsOf';
import { terminalPanelColumnsOf } from './terminalPanelColumnsOf';

const cellOf = ({ key }: { readonly key: string }): DockGridCell => ({ key, sizing: 'side' });

const panel = (key: TerminalPanel['key'], side: TerminalPanel['side']): TerminalPanel => ({
  key,
  shells: [],
  side,
});

const keysOf = (columns: ReadonlyArray<ReadonlyArray<DockGridCell>>) =>
  columns.map((column) => column.map((cell) => cell.key));

const COLUMNS = [[cellOf({ key: 'browser' })], [cellOf({ key: 'terminal' })]];

describe('terminal panels as dock cells', () => {
  it('leaves the grid alone with one panel', () => {
    const columns = terminalPanelColumnsOf({
      columns: COLUMNS,
      panels: [panel('terminal', null)],
      cellOf,
      hidden: [],
    });

    expect(columns).toBe(COLUMNS);
  });

  it('puts a panel split to the right in its own column after the first', () => {
    const columns = terminalPanelColumnsOf({
      columns: COLUMNS,
      panels: [panel('terminal', null), panel('terminal:2', 'right')],
      cellOf,
      hidden: [],
    });

    expect(keysOf(columns)).toEqual([['browser'], ['terminal'], ['terminal:2']]);
  });

  it('puts a panel split down under the first in the same column', () => {
    const columns = terminalPanelColumnsOf({
      columns: COLUMNS,
      panels: [panel('terminal', null), panel('terminal:2', 'down')],
      cellOf,
      hidden: [],
    });

    expect(keysOf(columns)).toEqual([['browser'], ['terminal', 'terminal:2']]);
  });

  it('places one panel down and one to the right together', () => {
    const columns = terminalPanelColumnsOf({
      columns: COLUMNS,
      panels: [panel('terminal', null), panel('terminal:2', 'right'), panel('terminal:3', 'down')],
      cellOf,
      hidden: [],
    });

    expect(keysOf(columns)).toEqual([['browser'], ['terminal', 'terminal:3'], ['terminal:2']]);
  });

  it('keeps an extra panel as a cell at the end when the first Terminal is not a cell', () => {
    const columns = terminalPanelColumnsOf({
      columns: [[cellOf({ key: 'browser' })]],
      panels: [panel('terminal', null), panel('terminal:2', 'right')],
      cellOf,
      hidden: [],
    });

    expect(keysOf(columns)).toEqual([['browser'], ['terminal:2']]);
  });

  it('leaves out an extra panel that is a guest of the stage', () => {
    const columns = terminalPanelColumnsOf({
      columns: COLUMNS,
      panels: [panel('terminal', null), panel('terminal:2', 'right')],
      cellOf,
      hidden: ['terminal:2'],
    });

    expect(columns).toBe(COLUMNS);
  });
});
