import { SettingsFrame } from '../../audit/SettingsFrame';
import { seedStorageScene } from '../../brand/StorageScene';
import { mockSceneIpc } from '../../mockSceneIpc';
import { useAppStore } from '../../../../../../store';
import type { StorageFolder } from '../../../../../../store/slices/storage/types';
import type { WorktreePlace } from '../../../../../../features/worktree/worktreePlace';

const PLACES = {
  default: { path: null, isThere: true, hasLostMark: false, defaultPath: null },
  chosen: {
    path: '/Volumes/Harborline/worktrees',
    isThere: true,
    hasLostMark: false,
    defaultPath: null,
  },
  away: {
    path: '/Volumes/Harborline engineering archive/checkouts for every repository/ledger-core and payments-api/worktrees',
    isThere: false,
    hasLostMark: false,
    defaultPath: null,
  },
} as const satisfies Readonly<Record<string, WorktreePlace>>;

type Variant = keyof typeof PLACES;

type Props = {
  readonly variant: Variant;
};

type SeedParams = Props;

type AwayParams = {
  readonly folder: StorageFolder;
};

const awayOf = ({ folder }: AwayParams): StorageFolder => {
  const path = `${PLACES.away.path}/ledger-core-1a2b3c/retire-export-cron`;
  return {
    ...folder,
    path,
    branch: 'hl/retire-the-legacy-export-cron-job-and-every-table-only-it-was-still-reading',
    sizeBytes: null,
    facts:
      folder.facts === null
        ? null
        : {
            ...folder.facts,
            path,
            lastCommitAt: null,
            reasons: ['place-away'],
            verdict: 'unavailable',
          },
  };
};

const seedOf =
  ({ variant }: SeedParams) =>
  (): void => {
    mockSceneIpc((command) => (command === 'worktree_place' ? PLACES[variant] : undefined));
    seedStorageScene();
    if (variant === 'away') {
      useAppStore.setState((state) => ({
        storageFolders: state.storageFolders.map((folder, index) =>
          index === 0 ? awayOf({ folder }) : folder,
        ),
      }));
    }
    useAppStore.setState({
      openSecurityFindings: {},
      dismissedSecurityFindings: {},
      loadSecurityFindings: async () => undefined,
    });
  };

const SEEDS = {
  default: seedOf({ variant: 'default' }),
  chosen: seedOf({ variant: 'chosen' }),
  away: seedOf({ variant: 'away' }),
} as const satisfies Readonly<Record<Variant, () => void>>;

type SceneProps = Props & {
  readonly section?: 'devtools' | 'storage';
};

const WorktreePlaceScene = ({ variant, section = 'devtools' }: SceneProps) => (
  <SettingsFrame focus={{ scope: 'app', section }} seed={SEEDS[variant]} />
);

export const WORKTREE_PLACE_SCENES = {
  'worktree-place-default': () => <WorktreePlaceScene variant="default" />,
  'worktree-place-chosen': () => <WorktreePlaceScene variant="chosen" />,
  'worktree-place-away': () => <WorktreePlaceScene variant="away" />,
  'worktree-place-away-folder': () => <WorktreePlaceScene variant="away" section="storage" />,
};
