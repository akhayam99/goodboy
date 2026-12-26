import type { MenuEntry } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../shared/utils/names';
import type { RunView } from '../../hooks/useRunView';

type Params = {
  readonly runView: RunView;
};

export const runViewEntriesOf = ({ runView }: Params): ReadonlyArray<MenuEntry> => [
  runView.isAgents
    ? {
        kind: 'item',
        key: 'view-chat',
        label: NAMES.chat,
        icon: CONCEPT_ICONS.chat,
        onSelect: runView.showChat,
      }
    : {
        kind: 'item',
        key: 'view-agents',
        label: NAMES.agents,
        icon: CONCEPT_ICONS.agents,
        onSelect: runView.showAgents,
      },
];
