import type { ComponentProps } from 'react';
import type { AppMenuList } from '../../../actions/AppMenuList';
import type { usePermissionAsk } from '../../hooks/usePermissionAsk';

type Entries = ComponentProps<typeof AppMenuList>['entries'];

type Params = {
  readonly ask: ReturnType<typeof usePermissionAsk>;
  readonly onAllowEverywhere: () => void;
};

export const ruleAskEntriesOf = ({ ask, onAllowEverywhere }: Params): Entries => [
  ...(ask.canAllowSession
    ? [
        {
          kind: 'item' as const,
          key: 'allow-session',
          label: ask.sessionLabel,
          isDisabled: ask.isAllowHeld,
          shouldStayOpen: true,
          onSelect: ask.allowSession,
        },
      ]
    : []),
  ...(ask.canAlwaysAllow
    ? [
        {
          kind: 'item' as const,
          key: 'allow-everywhere',
          label: `${ask.ruleLabel} everywhere`,
          isDisabled: ask.isAllowHeld,
          onSelect: onAllowEverywhere,
        },
      ]
    : []),
  ...(ask.canNeverAllow
    ? [
        {
          kind: 'item' as const,
          key: 'never-allow',
          label: ask.neverLabel,
          isDisabled: ask.isBusy,
          onSelect: ask.neverAllow,
        },
      ]
    : []),
];
