import { SettingsFrame } from '../../audit/SettingsFrame';
import { seedStorageScene } from '../../brand/StorageScene';
import { mockSceneIpc } from '../../mockSceneIpc';
import { useAppStore } from '../../../../../../store';
import type { WorktreePlace } from '../../../../../../features/worktree/worktreePlace';

const PLACES = {
  default: { path: null, isThere: true, defaultPath: null },
  chosen: { path: '/Volumes/Harborline/worktrees', isThere: true, defaultPath: null },
  away: {
    path: '/Volumes/Harborline engineering archive/checkouts for every repository/ledger-core and payments-api/worktrees',
    isThere: false,
    defaultPath: null,
  },
} as const satisfies Readonly<Record<string, WorktreePlace>>;

type Variant = keyof typeof PLACES;

type Props = {
  readonly variant: Variant;
};

type SeedParams = Props;

const seedOf =
  ({ variant }: SeedParams) =>
  (): void => {
    mockSceneIpc((command) => (command === 'worktree_place' ? PLACES[variant] : undefined));
    seedStorageScene();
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

const WorktreePlaceScene = ({ variant }: Props) => (
  <SettingsFrame focus={{ scope: 'app', section: 'storage' }} seed={SEEDS[variant]} />
);

export const WORKTREE_PLACE_SCENES = {
  'worktree-place-default': () => <WorktreePlaceScene variant="default" />,
  'worktree-place-chosen': () => <WorktreePlaceScene variant="chosen" />,
  'worktree-place-away': () => <WorktreePlaceScene variant="away" />,
};
