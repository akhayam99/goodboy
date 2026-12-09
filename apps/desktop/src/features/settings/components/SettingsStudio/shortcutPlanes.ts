import type { ShortcutId } from '../../../../shared/keyboard/registry';

export type ShortcutPlaneExample = {
  readonly first: ShortcutId;
  readonly last?: ShortcutId;
  readonly label?: string;
};

export type ShortcutPlaneRow = {
  readonly key: string;
  readonly modifiers: ReadonlyArray<string>;
  readonly rule: string;
  readonly isMacOnly: boolean;
  readonly examples: ReadonlyArray<ShortcutPlaneExample>;
};

export const SHORTCUT_PLANES: ReadonlyArray<ShortcutPlaneRow> = [
  {
    key: 'app',
    modifiers: ['cmd'],
    rule: 'Do something in the app.',
    isMacOnly: false,
    examples: [
      { first: 'palette.open' },
      { first: 'find.view' },
      { first: 'session.new' },
      { first: 'sessions.toggle' },
      { first: 'workspace.switcher' },
      { first: 'settings.shortcuts' },
    ],
  },
  {
    key: 'session',
    modifiers: ['cmd', 'shift'],
    rule: 'The bigger or other kind of the same thing.',
    isMacOnly: false,
    examples: [
      { first: 'search.open' },
      { first: 'session.archive' },
      { first: 'session.delete' },
      { first: 'session.prev', last: 'session.next', label: 'Session before and after' },
      { first: 'session.model' },
      { first: 'slot.close' },
    ],
  },
  {
    key: 'lens',
    modifiers: ['cmd', 'alt'],
    rule: 'Open a page of this session.',
    isMacOnly: false,
    examples: [
      { first: 'lens.overview' },
      { first: 'lens.workflows' },
      { first: 'lens.review' },
      { first: 'lens.files' },
      { first: 'lens.pr' },
      { first: 'innerColumn.toggle' },
      { first: 'session.nextNeedsYou' },
    ],
  },
  {
    key: 'place',
    modifiers: ['ctrl'],
    rule: 'Go to a place.',
    isMacOnly: true,
    examples: [
      { first: 'place.1', last: 'place.9', label: 'Places, in rail order' },
      { first: 'terminal.studio' },
      { first: 'session.switcher' },
    ],
  },
  {
    key: 'pane',
    modifiers: [],
    rule: 'Act on the row under you.',
    isMacOnly: false,
    examples: [
      { first: 'list.next', last: 'list.previous', label: 'Move down and up' },
      { first: 'list.open' },
      { first: 'list.openInTool' },
      { first: 'list.reply' },
      { first: 'list.star' },
      { first: 'list.search' },
    ],
  },
];
