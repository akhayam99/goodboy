import { brandId, type IsoDateTime, type Workspace, type WorkspaceId } from '@goodboy/types';
import { SETTING_SIDEBAR_HIDDEN } from '../../../../../../features/settings/settings';
import { useAppStore } from '../../../../../../store';
import type { WorkspaceAttentionEntry } from '../../../../../../store/slices/sidebar/state';
import { SWITCHER_SEEDS, type OtherSeed, type SwitcherVariant } from './switcherSceneSeeds';

type Params = {
  readonly variant: SwitcherVariant;
};

type OtherParams = {
  readonly base: Workspace;
  readonly seed: OtherSeed;
};

const LONG_CURRENT = 'Harborline, everything that touches money, the ledger and the public API';

const workspaceOf = ({ base, seed }: OtherParams): Workspace => {
  const at = brandId<IsoDateTime>({ value: new Date(Date.now() - seed.agoMs).toISOString() });
  return {
    ...base,
    id: brandId<WorkspaceId>({ value: `mock-switcher-${seed.id}` }),
    name: seed.name,
    slug: seed.id,
    lastAccessedAt: at,
    ...(seed.isDisconnected === true && { disconnectedAt: at }),
  };
};

export const seedSwitcher = ({ variant }: Params): void => {
  const state = useAppStore.getState();
  const [base] = state.workspaces;
  if (base === undefined) {
    return;
  }
  const others = SWITCHER_SEEDS[variant].map((seed) => ({
    seed,
    workspace: workspaceOf({ base, seed }),
  }));
  const connected = others.filter(({ seed }) => seed.isDisconnected !== true);
  const attentionFromDatabase: Record<string, WorkspaceAttentionEntry> = {};
  const windowPresence: Record<string, WorkspaceId | null> = { ...state.windowPresence };
  for (const { seed, workspace } of connected) {
    if (seed.reasonWords !== undefined) {
      attentionFromDatabase[workspace.id] = {
        count: seed.reasonWords.length,
        tone: 'warning',
        reasonWords: seed.reasonWords,
      };
    }
    if (seed.isInOtherWindow === true) {
      windowPresence[`window-${seed.id}`] = workspace.id;
    }
  }
  useAppStore.setState({
    workspaces: [
      variant === 'long' ? { ...base, name: LONG_CURRENT } : base,
      ...connected.map(({ workspace }) => workspace),
    ],
    disconnectedWorkspaces: others
      .filter(({ seed }) => seed.isDisconnected === true)
      .map(({ workspace }) => workspace),
    loadDisconnectedWorkspaces: async () => undefined,
    attentionFromDatabase,
    windowPresence,
    unreadWorkspaceIds: new Set(
      connected.filter(({ seed }) => seed.isUnread === true).map(({ workspace }) => workspace.id),
    ),
    ...(variant === 'busy' && {
      openWorkspace: async () => ({ kind: 'needs-confirm' as const, running: 3 }),
    }),
    ...(variant === 'bar' && {
      settings: { ...state.settings, [SETTING_SIDEBAR_HIDDEN]: '1' },
    }),
  });
};
