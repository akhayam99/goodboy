import type { WorkspaceId } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { refreshMail } from '../../mail/refreshMail';
import type { PaletteEntry } from '../types';

type Params = {
  readonly workspaceId: WorkspaceId | null;
  readonly hasMailbox: boolean;
};

export const refreshMailEntries = ({
  workspaceId,
  hasMailbox,
}: Params): ReadonlyArray<PaletteEntry> =>
  workspaceId === null || !hasMailbox
    ? []
    : [
        {
          key: 'action:refresh-mail',
          label: 'Refresh mail',
          secondary: ['reload mail', 'check for new mail'],
          kind: 'action',
          group: 'action',
          icon: CONCEPT_ICONS.refresh,
          run: () => refreshMail({ workspaceId }),
        },
      ];
