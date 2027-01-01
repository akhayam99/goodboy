import type {
  HistorySecret,
  PublishPlan,
  SecretVersion,
} from '../../../../../shared/lib/folderPublish/publishPlan';
import { FIRST_COMMIT_PLAN } from './firstCommitSeed';
import type { GitLaterState } from './GitLaterScene';

type Params = {
  readonly state: GitLaterState;
};

const REGISTRY: SecretVersion = {
  blob: 'registry',
  commit: 'a1b2c3d'.padEnd(40, '0'),
  date: 1773316800,
  title: 'Add registry',
  held: null,
  hint: { kind: 'line', line: 3 },
};

const NPMRC: HistorySecret = { path: '.npmrc', versions: [REGISTRY] };

const TWELVE: ReadonlyArray<HistorySecret> = [
  NPMRC,
  ...[
    'apps/storefront/.env.production',
    'apps/storefront/config/credentials.json',
    'services/payments-api/deploy/environments/production/secrets.yaml',
    'services/payments-api/.npmrc',
    'services/ledger-core/.npmrc',
    'services/ledger-core/config/secrets.yaml',
    'services/notify-relay/.env.staging',
    'services/notify-relay/.npmrc',
    'packages/ui/.npmrc',
    'infra/terraform.tfvars',
    'scripts/release/.env',
  ].map((path) => ({
    path,
    versions: [
      { ...REGISTRY, blob: path, title: 'Move the configuration of each service', hint: null },
    ],
  })),
];

const DEPLOY_KEY: HistorySecret = {
  path: 'infra/deploy/id_rsa',
  versions: [{ ...REGISTRY, blob: 'deploy-key', held: 'private_key', hint: null }],
};

const TOKEN_ON_DISK: HistorySecret = {
  path: '.npmrc',
  versions: [
    { blob: 'token', commit: null, date: null, title: null, held: 'token', hint: null },
    REGISTRY,
  ],
};

const SECRETS_OF: ReadonlyMap<GitLaterState, ReadonlyArray<HistorySecret>> = new Map([
  ['publish-secret', [NPMRC]],
  ['publish-looks', TWELVE],
  ['publish-key', [DEPLOY_KEY, ...TWELVE]],
  ['publish-key-waits', [TOKEN_ON_DISK]],
]);

export const publishPlanOf = ({ state }: Params): PublishPlan | null => {
  const historySecrets = SECRETS_OF.get(state);
  if (historySecrets === undefined) {
    return null;
  }
  return {
    ...FIRST_COMMIT_PLAN,
    start: 'changes',
    secretsInHistory: historySecrets.map(({ path }) => path),
    listId: 'scene',
    settledCommit: null,
    historySecrets,
  };
};
