import { useState } from 'react';
import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { gitlabTokenProof } from '../../../integrations/gitlab/gitlabTokenProof';
import { normalizeHostUrl } from '../../../integrations/shared/normalizeHostUrl';
import { checkKeyOf } from '../../checkKeyOf';
import { ConnectTextField } from '../../ConnectFrame/ConnectTextField';
import { CONNECT_SOURCES } from '../../connectSources';
import { gitlabProofOf, type GitlabProof } from '../../gitlabProofOf';
import { gitlabTokenPageOf } from '../../gitlabTokenPageOf';
import { useToolConnect } from '../../hooks/useToolConnect';
import { hostNameOf } from '../../hostNameOf';
import { TokenConnect } from '../../TokenConnect';
import type { ToolConnectProps } from '../../toolConnectProps';
import { workspaceRepoPathOf } from '../../workspaceRepoPathOf';

const DEFAULT_HOST = 'https://gitlab.com';
const LABEL = 'GitLab';

export const GitlabConnect = ({
  workspaceId,
  need: firstNeed,
  why,
  hasHead,
  isFlat,
  shouldTakeFocus,
  onDone,
  onClose,
}: ToolConnectProps) => {
  const connect = useToolConnect({ workspaceId, tool: 'gitlab', label: LABEL, noun: 'token' });
  const held = connect.held?.provider === 'gitlab' ? connect.held : null;
  const [need, setNeed] = useState(firstNeed);
  const [hostText, setHostText] = useState(held?.config.host ?? DEFAULT_HOST);
  const [isOwnServer, setIsOwnServer] = useState(false);
  const host = normalizeHostUrl({ input: hostText, fallback: DEFAULT_HOST });

  return (
    <TokenConnect<GitlabProof>
      tool="gitlab"
      owner="gitlab"
      words={{
        label: LABEL,
        noun: 'token',
        place: hostNameOf({ url: host }),
        getTitle: 'Create a token in GitLab',
        getHelp: 'The name and the right are filled in.',
        gotTitle: 'Token created',
        openLabel: 'Open GitLab',
        weakTitle: "This token can read, but it can't open merge requests",
        weakHelp: 'To open a merge request, GitLab asks for api.',
        weakOpenLabel: need === 'write' ? 'Open GitLab with api' : 'Open GitLab with read_api',
        deniedHelp: 'GitLab asks for read_api, or for api to write too.',
        notFoundHelp: `No GitLab answers at ${hostNameOf({ url: host })}.`,
        chooseTitle: '',
        chooseHelp: null,
      }}
      rights={CONNECT_SOURCES.gitlab[need].rights}
      pageUrl={gitlabTokenPageOf({ host, need })}
      endedTitle={connect.endedTitle}
      previous={
        held === null
          ? null
          : {
              key: held.config.userId,
              name: held.config.username ?? held.config.userName,
              credentialId: held.credentialId,
            }
      }
      why={why}
      hasHead={hasHead}
      isFlat={isFlat}
      shouldTakeFocus={shouldTakeFocus}
      isElsewhere={connect.isElsewhere}
      fieldsKey={host}
      onPickSaved={(credential) => {
        if (credential.account !== '') {
          setHostText(credential.account);
        }
      }}
      headAction={
        held === null && !isOwnServer ? (
          <Button size="sm" variant="quiet" onClick={() => setIsOwnServer(true)}>
            My own server
          </Button>
        ) : null
      }
      address={
        isOwnServer ? (
          <ConnectTextField
            label="Address of your server"
            placeholder="gitlab.example.com"
            value={hostText === DEFAULT_HOST ? '' : hostText}
            shouldFocus
            onType={setHostText}
          />
        ) : null
      }
      more={
        need === 'read' ? (
          <Button size="sm" variant="quiet" onClick={() => setNeed('write')}>
            Let it open merge requests too
          </Button>
        ) : null
      }
      check={async ({ key }) => {
        const { credentialId, secret } = checkKeyOf({ key });
        const projectPath = workspaceRepoPathOf({
          projects: useAppStore.getState().projects,
          workspaceId,
          host,
        });
        const found = await gitlabTokenProof({ credentialId, host, token: secret, projectPath });
        return gitlabProofOf({ found, host, need });
      }}
      save={({ key, proof }) => {
        const { user, scopes, expiresAt } = proof.found;
        return connect.save({
          key,
          isSameAccount: held?.config.userId === String(user.id),
          label: user.name,
          account: host,
          config: {
            userName: user.name,
            userId: String(user.id),
            username: user.username,
            host,
            scopes: scopes ?? undefined,
            endsAt: expiresAt ?? undefined,
          },
        });
      }}
      onDone={onDone}
      onClose={onClose}
    />
  );
};
