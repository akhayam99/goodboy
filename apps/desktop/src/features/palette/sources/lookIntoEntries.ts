import { ScanSearch } from '@goodboy/ui/icons';
import { lookKeyOf } from '../../../shared/dock/lookKeyOf';
import { openAsks, type AskRefusal } from '../../../shared/dock/openAsks';
import type { PaletteEntry } from '../types';

type RefusedParams = { readonly refusal: AskRefusal };

type Params = {
  readonly askKey: string | null;
  readonly onRefused: (params: RefusedParams) => void;
};

export const lookIntoEntries = ({ askKey, onRefused }: Params): ReadonlyArray<PaletteEntry> =>
  askKey?.startsWith('thread:') !== true
    ? []
    : [
        {
          key: 'action:look-into-thread',
          label: 'Look into this thread',
          secondary: ['bug', 'find the cause', 'analysis'],
          kind: 'action',
          group: 'action',
          icon: ScanSearch,
          shortcut: 'list.look',
          run: () => {
            void openAsks
              .of({ key: lookKeyOf({ askKey }) })
              ?.press({ question: null })
              .then((refusal) => {
                if (refusal !== null) {
                  onRefused({ refusal });
                }
              });
          },
        },
      ];
