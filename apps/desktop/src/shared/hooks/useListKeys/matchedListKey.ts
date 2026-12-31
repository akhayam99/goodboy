import { eventMatches } from '../../keyboard/dispatcher';
import { SHORTCUTS, type ShortcutId } from '../../keyboard/registry';

const LIST_KEY_IDS = [
  'list.next',
  'list.previous',
  'list.open',
  'list.openInTool',
  'list.reply',
  'list.ask',
  'list.look',
  'list.star',
  'list.dismiss',
  'list.later',
  'list.search',
] as const satisfies ReadonlyArray<ShortcutId>;

export type ListKeyId = (typeof LIST_KEY_IDS)[number];

const CHARACTER_ALIASES: Readonly<Partial<Record<ListKeyId, ReadonlySet<string>>>> = {
  'list.next': new Set(['ArrowDown']),
  'list.previous': new Set(['ArrowUp']),
  'list.open': new Set(['Enter']),
  'list.search': new Set(['/']),
};

type Params = {
  readonly event: KeyboardEvent;
};

export const matchedListKey = ({ event }: Params): ListKeyId | null =>
  LIST_KEY_IDS.find((id) => {
    if (CHARACTER_ALIASES[id]?.has(event.key) === true) {
      return true;
    }
    if (!eventMatches({ event, entry: SHORTCUTS[id] })) {
      return false;
    }
    return id !== 'list.search' || event.key === '/';
  }) ?? null;
