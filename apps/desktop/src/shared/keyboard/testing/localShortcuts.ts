import type { ShortcutId } from '../registry';

type LocalReader = {
  readonly file: string;
  readonly mentions: string;
};

const DESKTOP = 'apps/desktop/src';
const LIST_KEYS = `${DESKTOP}/shared/hooks/useListKeys/matchedListKey.ts`;
const REVIEW_FLOW = `${DESKTOP}/features/resolve/components/ReviewFlow/index.tsx`;
const ESCAPE_STACK: LocalReader = { file: 'packages/ui/src/escape.ts', mentions: 'Escape' };

export const LOCAL_SHORTCUTS = {
  'voice.talk': {
    file: `${DESKTOP}/features/voice/hooks/useVoiceTalkKey/index.ts`,
    mentions: 'voice.talk',
  },
  'nav.crumbUp': {
    file: `${DESKTOP}/app/hooks/useAppShortcuts/closeCurrentLevel.ts`,
    mentions: 'dismissTopEscapeLayer',
  },
  'overlay.close': ESCAPE_STACK,
  'selection.clear': ESCAPE_STACK,
  'composer.submit': {
    file: `${DESKTOP}/shared/keyboard/isSubmitChord.ts`,
    mentions: 'composer.submit',
  },
  'composer.send': {
    file: `${DESKTOP}/shared/components/PromptField/promptKeyAction.ts`,
    mentions: 'composer.send',
  },
  'composer.newLine': {
    file: `${DESKTOP}/shared/components/PromptField/promptKeyAction.ts`,
    mentions: 'shiftKey',
  },
  'menu.open': {
    file: `${DESKTOP}/features/actions/useObjectMenuTrigger/index.ts`,
    mentions: 'F10',
  },
  'terminal.newTab': {
    file: `${DESKTOP}/features/terminal/components/TerminalDrawer/TerminalDrawerBody.tsx`,
    mentions: 'terminal.newTab',
  },
  'terminal.renameTab': {
    file: `${DESKTOP}/features/terminal/components/TerminalStudio/TerminalRowName.tsx`,
    mentions: 'terminal.renameTab',
  },
  'list.next': { file: LIST_KEYS, mentions: 'list.next' },
  'list.previous': { file: LIST_KEYS, mentions: 'list.previous' },
  'list.openInTool': { file: LIST_KEYS, mentions: 'list.openInTool' },
  'list.reply': { file: LIST_KEYS, mentions: 'list.reply' },
  'list.star': { file: LIST_KEYS, mentions: 'list.star' },
  'list.dismiss': { file: LIST_KEYS, mentions: 'list.dismiss' },
  'list.search': { file: LIST_KEYS, mentions: 'list.search' },
  'review.next': { file: REVIEW_FLOW, mentions: 'review.next' },
  'review.previous': { file: REVIEW_FLOW, mentions: 'review.previous' },
  'review.down': { file: REVIEW_FLOW, mentions: 'review.down' },
  'review.up': { file: REVIEW_FLOW, mentions: 'review.up' },
  'review.select': { file: REVIEW_FLOW, mentions: 'review.select' },
  'review.selectAll': { file: REVIEW_FLOW, mentions: 'review.selectAll' },
  'review.accept': { file: REVIEW_FLOW, mentions: 'review.accept' },
  'review.edit': { file: REVIEW_FLOW, mentions: 'review.edit' },
  'review.reply': { file: REVIEW_FLOW, mentions: 'review.reply' },
  'review.skip': { file: REVIEW_FLOW, mentions: 'review.skip' },
  'review.undo': { file: REVIEW_FLOW, mentions: 'review.undo' },
  'review.fix': { file: REVIEW_FLOW, mentions: 'review.fix' },
} as const satisfies Partial<Record<ShortcutId, LocalReader>>;
