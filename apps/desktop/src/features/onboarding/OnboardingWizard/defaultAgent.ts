import { getSetting, setSetting } from '@goodboy/db';
import { type ProviderId, type WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { useAppStore } from '../../../store';
import { isProviderId } from '@goodboy/types/helpers';

const SETTING_DEFAULT_AGENT = 'agents.default';

export const loadDefaultAgent = async (): Promise<ProviderId | null> => {
  const raw = await getSetting(tauriDatabase, SETTING_DEFAULT_AGENT);
  return raw !== null && isProviderId(raw) ? raw : null;
};

type SaveParams = {
  readonly providerId: ProviderId;
};

export const saveDefaultAgent = ({ providerId }: SaveParams): Promise<void> =>
  setSetting(tauriDatabase, SETTING_DEFAULT_AGENT, providerId);

type WorkspaceAgentParams = {
  readonly workspaceId: WorkspaceId;
  readonly providerId: ProviderId;
};

export const fillWorkspaceAgent = async ({
  workspaceId,
  providerId,
}: WorkspaceAgentParams): Promise<void> => {
  await useAppStore.getState().loadWorkspaceOverrides(workspaceId);
  const { workspaceOverrides, patchWorkspaceOverrides } = useAppStore.getState();
  const overrides = workspaceOverrides[workspaceId];
  const hasOwnAgent =
    (overrides?.defaultProviderId ?? null) !== null || (overrides?.providerPool ?? null) !== null;
  if (hasOwnAgent) {
    return;
  }
  await patchWorkspaceOverrides({ workspaceId, patch: { defaultProviderId: providerId } });
};

export const putAgentFirst = async ({
  workspaceId,
  providerId,
}: WorkspaceAgentParams): Promise<void> => {
  const { workspaceOverrides, setProviderPolicy, patchWorkspaceOverrides } = useAppStore.getState();
  const policy = workspaceOverrides[workspaceId]?.providerPool ?? null;
  if (policy === null) {
    await patchWorkspaceOverrides({ workspaceId, patch: { defaultProviderId: providerId } });
    return;
  }
  const entry = policy.find(({ id }) => id === providerId);
  await setProviderPolicy({
    workspaceId,
    policy: [
      { ...entry, id: providerId, state: 'on' },
      ...policy.filter(({ id }) => id !== providerId),
    ],
  });
};
