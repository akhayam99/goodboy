import type {
  IntegrationBinding,
  IntegrationCredentialId,
  IsoDateTime,
  WorkspaceIntegrationProvider,
} from '@goodboy/types';
import { brandId } from '@goodboy/types';
import type { IntegrationKeyStatus } from '../../../../../../store/slices/integrations/state';
import { useAppStore } from '../../../../../../store';
import { ConnectionsFrame } from '../../audit/ConnectionsFrame';
import { mockSceneIpc } from '../../mockSceneIpc';
import { bindingRowsOf } from './bindingRowsOf';
import { TOOL_FRAME_ANSWERS } from './toolFrameAnswers';
import { SETTINGS_WORKSPACE_ID } from '../../audit/settingsSeed';
import { dateInDays } from './dateInDays';

type Look = 'works' | 'repair' | 'first' | 'closed' | 'refused';

type Props = {
  readonly look: Look;
};

type CredentialParams = {
  readonly tool: WorkspaceIntegrationProvider;
};

const AT = brandId<IsoDateTime>({ value: '2026-12-20T08:00:00.000Z' });

const credentialOf = ({ tool }: CredentialParams): IntegrationCredentialId =>
  brandId<IntegrationCredentialId>({ value: `scene-credential-${tool}` });

const placeOf = ({ tool }: CredentialParams) => ({
  id: brandId<IntegrationBinding['id']>({ value: `scene-binding-${tool}` }),
  workspaceId: SETTINGS_WORKSPACE_ID,
  projectId: null,
  credentialId: credentialOf({ tool }),
  createdAt: AT,
  updatedAt: AT,
});

const endsSoon = (): string => dateInDays({ days: 6 });

const bindings = (): ReadonlyArray<IntegrationBinding> => [
  {
    ...placeOf({ tool: 'gitlab' }),
    provider: 'gitlab',
    config: {
      userName: 'Platform Lead',
      userId: '42',
      username: 'platform-lead',
      host: 'https://gitlab.northwind.dev',
      scopes: ['read_api'],
      endsAt: endsSoon(),
    },
  },
  {
    ...placeOf({ tool: 'linear' }),
    provider: 'linear',
    config: {
      workspaceUrlKey: 'harborline',
      viewerUserId: 'scene-robin',
      viewerName: 'Robin Hale',
    },
  },
];

const statusOfLook = {
  works: 'works',
  repair: 'missing',
  first: 'works',
  closed: 'works',
  refused: 'works',
} as const satisfies Record<Look, IntegrationKeyStatus>;

const seedOf = {
  works: () => seed({ look: 'works' }),
  repair: () => seed({ look: 'repair' }),
  first: () => seed({ look: 'first' }),
  closed: () => seed({ look: 'closed' }),
  refused: () => seed({ look: 'refused' }),
} as const satisfies Record<Look, () => void>;

const READS_KEY = 'voice.readsMeetings';
const REFUSED = JSON.stringify({ isOn: true, allowed: [], refused: ['anthropic', 'copilot'] });

const seed = ({ look }: Props): void => {
  const isFirst = look === 'first';
  const held = isFirst ? [] : bindings();
  mockSceneIpc((command, payload) =>
    command === 'db_select'
      ? bindingRowsOf({ payload, bindings: held })
      : TOOL_FRAME_ANSWERS[command],
  );
  useAppStore.setState((state) => ({
    workspaceIntegrations: { [SETTINGS_WORKSPACE_ID]: held },
    integrationCredentials: [],
    calendarSources: [],
    mailAccounts: [],
    loadMailAccounts: async () => undefined,
    loadCalendarSources: async () => undefined,
    checkTools: async () => undefined,
    ...(look === 'refused' && {
      settings: { ...state.settings, [READS_KEY]: REFUSED },
      loadSetting: async () => REFUSED,
    }),
    githubStatus: isFirst ? null : state.githubStatus,
    githubWorkspaceStatus: isFirst ? {} : state.githubWorkspaceStatus,
    providers: isFirst
      ? state.providers.map((provider) => ({
          ...provider,
          connection: provider.id === 'anthropic' ? 'installed_disconnected' : 'missing',
          identity: null,
        }))
      : state.providers.map((provider) => ({
          ...provider,
          ...(look === 'works' &&
            provider.id === 'codex' && { connection: 'connected' as const, error: null }),
          ...(look === 'refused' &&
            ['anthropic', 'copilot'].includes(provider.id) && {
              connection: 'connected' as const,
              error: null,
            }),
          version: look === 'works' ? '99.0.0' : provider.version,
        })),
    integrationKeyChecks: {
      [credentialOf({ tool: 'gitlab' })]: { status: 'works', checkedAt: Date.now() },
      [credentialOf({ tool: 'linear' })]: { status: statusOfLook[look], checkedAt: Date.now() },
    },
  }));
};

export const AccountsScene = ({ look }: Props) => (
  <ConnectionsFrame focus={null} hasWorkspace={look !== 'closed'} seed={seedOf[look]} />
);
