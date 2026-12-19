import { Trash2 } from '@goodboy/ui/icons';
import type { MenuEntry } from '@goodboy/ui';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import type { BrowserMoreOff } from './browserMoreRows';
import type { ClearDataRows } from './clearDataRowOf';

type Params = {
  readonly clearData: ClearDataRows;
  readonly isOff: BrowserMoreOff;
};

type ItemEntry = Extract<MenuEntry, { readonly kind: 'item' }>;

const CLEAR_VERB = 'Clear site data';

export const browserClearRowsOf = ({ clearData, isOff }: Params): ReadonlyArray<ItemEntry> => {
  const isDestructive = actionIntentOf({ verb: CLEAR_VERB }) === 'destructive';
  const everything: ItemEntry = {
    kind: 'item',
    key: 'clearEverySite',
    label: clearData.everything.label,
    icon: Trash2,
    isDestructive,
    isDisabled: isOff.isClearDataOff,
    confirm: clearData.everything.confirm,
    onSelect: clearData.everything.onSelect,
  };
  if (clearData.site === null) {
    return [everything];
  }
  return [
    {
      kind: 'item',
      key: 'clearSiteData',
      label: clearData.site.label,
      icon: Trash2,
      isDestructive,
      isDisabled: isOff.isClearDataOff,
      confirm: clearData.site.confirm,
      onSelect: clearData.site.onSelect,
    },
    everything,
  ];
};
