import type { MenuEntry } from '@goodboy/ui';
import { OctagonX } from '@goodboy/ui/icons';
import type { ConversationStop } from '../../../../shared/types/conversationStop';
import { NAMES } from '../../../../shared/utils/names';

type Params = {
  readonly stop: ConversationStop | null;
};

export const leadStopEntryOf = ({ stop }: Params): ReadonlyArray<MenuEntry> => {
  if (stop === null) {
    return [];
  }
  const isStopping = stop.phase === 'stopping';
  return [
    {
      kind: 'item',
      key: 'stop-run',
      label: isStopping ? NAMES.stopping : stop.label,
      icon: OctagonX,
      isDestructive: true,
      isBusy: isStopping,
      isDisabled: isStopping,
      onSelect: stop.stop,
    },
  ];
};
