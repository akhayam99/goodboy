import { useState } from 'react';
import { Button } from '@goodboy/ui';
import { countNoun } from '../../../shared/utils/countNoun';
import { useAppStore } from '../../../store';
import { configFromBitbucketConnection } from '../../../store/slices/integrations/configFromBitbucketConnection';
import {
  bitbucketTokenProof,
  type BitbucketTokenProof,
} from '../../integrations/bitbucket/bitbucketTokenProof';
import { normalizeWorkspaceSlug } from '../../integrations/bitbucket/normalizeWorkspaceSlug';
import { bitbucketEmailOf } from '../bitbucketEmailOf';
import { checkKeyOf } from '../checkKeyOf';
import { ConnectTextField } from '../ConnectFrame/ConnectTextField';
import type { ConnectFact, ConnectProof } from '../connectProof';
import { CONNECT_SOURCES } from '../connectSources';
import { useToolConnect } from '../hooks/useToolConnect';
import { savedBindingOf } from '../savedBindingOf';
import { TokenConnect } from '../TokenConnect';
import type { ToolConnectProps } from '../toolConnectProps';
import { workspaceRepoPathOf } from '../workspaceRepoPathOf';

type BitbucketProof = ConnectProof & {
  readonly found: BitbucketTokenProof;
  readonly email: string;
};

type FoundParams = {
  readonly found: BitbucketTokenProof;
};

const LABEL = 'Bitbucket';
const HOST = 'https://bitbucket.org';

const bitbucketFactsOf = ({ found }: FoundParams): ReadonlyArray<ConnectFact> => [
  ...(found.repoCount === null
    ? []
    : [
        {
          isAllowed: true,
          text: countNoun({ count: found.repoCount, one: 'repository', many: 'repositories' }),
        },
      ]),
  { isAllowed: false, text: "Bitbucket doesn't say if this token can write" },
];

const accountKeyOf = ({ found }: FoundParams): string =>
  found.connection.user.accountId ?? found.connection.user.uuid;

export const BitbucketConnect = ({
  workspaceId,
  need: firstNeed,
  why,
  hasHead,
  isFlat,
  shouldTakeFocus,
  onDone,
  onClose,
}: ToolConnectProps) => {
  const connect = useToolConnect({ workspaceId, tool: 'bitbucket', label: LABEL, noun: 'token' });
  const held = connect.held?.provider === 'bitbucket' ? connect.held : null;
  const [need, setNeed] = useState(firstNeed);
  const [slugText, setSlugText] = useState(
    () =>
      held?.config.workspaceSlug ??
      workspaceRepoPathOf({
        projects: useAppStore.getState().projects,
        workspaceId,
        host: HOST,
      })?.split('/')[0] ??
      '',
  );
  const [savedEmail, setSavedEmail] = useState('');
  const slug = normalizeWorkspaceSlug({ input: slugText });
  const source = CONNECT_SOURCES.bitbucket;

  return (
    <TokenConnect<BitbucketProof>
      tool="bitbucket"
      owner="atlassian"
      words={{
        label: LABEL,
        noun: 'token',
        place: 'bitbucket.org',
        getTitle: 'Create a token in Atlassian',
        getHelp: 'Press Create API token with scopes, then pick Bitbucket.',
        gotTitle: 'Token created',
        openLabel: 'Open Atlassian',
        weakTitle: "This token can't read repositories",
        weakHelp: 'Bitbucket asks for read:repository:bitbucket.',
        weakOpenLabel: 'Open Atlassian',
        deniedHelp: 'Bitbucket asks for the rights to read.',
        notFoundHelp: `No workspace answers at bitbucket.org/${slug}.`,
        chooseTitle: '',
        chooseHelp: null,
      }}
      rights={source[need].rights}
      canCopyRights
      pageUrl={source.pageUrl}
      endedTitle={connect.endedTitle}
      previous={
        held?.config.accountId === undefined
          ? null
          : {
              key: held.config.accountId,
              name: held.config.displayName ?? held.config.workspaceSlug,
              credentialId: held.credentialId,
            }
      }
      why={why}
      hasHead={hasHead}
      isFlat={isFlat}
      shouldTakeFocus={shouldTakeFocus}
      isElsewhere={connect.isElsewhere}
      fieldsKey={slug}
      onPickSaved={async (credential) => {
        const binding = await savedBindingOf({
          provider: 'bitbucket',
          credentialId: credential.id,
        });
        setSavedEmail(binding?.config.email ?? bitbucketEmailOf({ account: credential.account }));
        if (slug === '' && binding !== null) {
          setSlugText(binding.config.workspaceSlug);
        }
      }}
      hasFields={slug !== ''}
      fieldsOf={({ isLocked, onEnter }) => (
        <ConnectTextField
          label="Workspace"
          placeholder="The name after bitbucket.org"
          value={slugText}
          isLocked={isLocked}
          shouldFocus={slug === ''}
          onType={setSlugText}
          onEnter={onEnter}
        />
      )}
      more={
        need === 'read' ? (
          <Button size="sm" variant="quiet" onClick={() => setNeed('write')}>
            Let it open pull requests too
          </Button>
        ) : null
      }
      check={async ({ key }) => {
        const { credentialId, secret } = checkKeyOf({ key });
        const email = key.kind === 'saved' ? savedEmail : '';
        const found = await bitbucketTokenProof({
          credentialId,
          workspaceSlug: slug,
          email,
          apiToken: secret,
        });
        const { user, workspace } = found.connection;
        return {
          who: user.displayName,
          name: user.displayName,
          where: `bitbucket.org/${workspace.slug}`,
          accountKey: accountKeyOf({ found }),
          facts: bitbucketFactsOf({ found }),
          items: [],
          endsAt: null,
          isEnough: found.canReadRepos,
          canRead: found.canReadRepos,
          found,
          email,
        };
      }}
      save={({ key, proof }) => {
        const { connection } = proof.found;
        return connect.save({
          key,
          isSameAccount: held?.config.accountId === proof.accountKey,
          label: connection.user.displayName,
          account: `bitbucket.org/${connection.workspace.slug}`,
          config: { ...configFromBitbucketConnection({ connection }), email: proof.email },
        });
      }}
      onDone={onDone}
      onClose={onClose}
    />
  );
};
