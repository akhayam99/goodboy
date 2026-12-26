import { useState } from 'react';
import type {
  IntegrationBindingConfig,
  WorkspaceId,
  WorkspaceIntegrationProvider,
} from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { ConnectKey } from '../../connectKey';
import { endedTitleOf } from '../../endedTitleOf';
import { toolKeyOf } from '../../toolKeyOf';
import { useConnectedElsewhere } from '../useConnectedElsewhere';
import { useToolBinding } from '../useToolBinding';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly tool: WorkspaceIntegrationProvider;
  readonly label: string;
  readonly noun: 'token' | 'key';
};

type SaveParams = {
  readonly key: ConnectKey;
  readonly isSameAccount: boolean;
  readonly label: string;
  readonly account: string;
  readonly config: IntegrationBindingConfig;
};

export const useToolConnect = ({ workspaceId, tool, label, noun }: Params) => {
  const { binding, status } = useToolBinding({ workspaceId, tool });
  const [held] = useState(binding);
  const isElsewhere = useConnectedElsewhere({ binding, status });
  const saveToolConnection = useAppStore((state) => state.saveToolConnection);
  const [endedTitle] = useState(() =>
    endedTitleOf({
      label,
      noun,
      status,
      endsAt: held?.provider === 'gitlab' ? (held.config.endsAt ?? null) : null,
      nowMs: Date.now(),
    }),
  );
  const save = ({ key, isSameAccount, label: name, account, config }: SaveParams): Promise<void> =>
    saveToolConnection({
      workspaceId,
      provider: tool,
      config,
      key: toolKeyOf({ key, isSameAccount, label: name, account }),
    });

  return { held, isElsewhere, endedTitle, save };
};
