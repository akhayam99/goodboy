import { Smartphone } from '@goodboy/ui/icons';
import { isOffered } from '../../../shared/platform/isOffered';
import { NAMES, formerNamesOf } from '../../../shared/utils/names';
import type { PaletteEntry } from '../types';

type Params = {
  readonly run: () => void;
};

export const pairIphoneEntries = ({ run }: Params): ReadonlyArray<PaletteEntry> =>
  isOffered({ thing: 'phone' })
    ? [
        {
          key: 'action:pair-device',
          label: NAMES.pairIphone,
          secondary: formerNamesOf(NAMES.pairIphone),
          kind: 'page',
          group: 'action',
          icon: Smartphone,
          run,
        },
      ]
    : [];
