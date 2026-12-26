import { useMemo } from 'react';
import type { MenuEntry } from '@goodboy/ui';
import type { RelatedMenu } from '../../relatedMenu';
import { toMenuEntries } from '../../toMenuEntries';
import type { ActionEnv } from '../../types';
import { useObjectActions } from '../../useObjectActions';

type Params = {
  readonly related: RelatedMenu | null;
  readonly env: ActionEnv;
};

const NO_ENTRIES: ReadonlyArray<MenuEntry> = [];

const NOTHING_BLOCKED: Readonly<Record<string, string>> = {};

export const useRelatedEntry = ({ related, env }: Params): ReadonlyArray<MenuEntry> => {
  const { actions, run } = useObjectActions({ target: related?.target ?? null, env });
  const label = related?.label ?? null;
  const blockedReasons = related?.blockedReasons ?? NOTHING_BLOCKED;
  return useMemo(() => {
    const shortLabels = new Map(actions.map((action) => [action.id, action.shortLabel]));
    const children = toMenuEntries({ actions, env, run }).flatMap((entry) =>
      entry.kind === 'item'
        ? [
            {
              ...entry,
              label: shortLabels.get(entry.key) ?? entry.label,
              blockedReason: blockedReasons[entry.key] ?? entry.blockedReason,
            },
          ]
        : [],
    );
    const [first] = children;
    if (label === null || first === undefined) {
      return NO_ENTRIES;
    }
    return [
      {
        kind: 'item',
        key: 'related',
        label,
        icon: first.icon,
        children,
        onSelect: () => undefined,
      },
    ];
  }, [actions, blockedReasons, env, label, run]);
};
