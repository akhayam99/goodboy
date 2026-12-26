import { useState } from 'react';
import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { gitlabTokenProof } from '../../../integrations/gitlab/gitlabTokenProof';
import { checkKeyOf } from '../../checkKeyOf';
import { ConnectTextField } from '../../ConnectFrame/ConnectTextField';
import { CONNECT_SOURCES } from '../../connectSources';
import { gitlabAccountKeyOf } from '../../gitlabAccountKeyOf';
import { gitlabProofOf, type GitlabProof } from '../../gitlabProofOf';
import { gitlabTokenPageOf } from '../../gitlabTokenPageOf';
import { useHostField } from '../../hooks/useHostField';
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
  const [isOwnServer, setIsOwnServer] = useState(false);
  const field = useHostField({ initial: held?.config.host ?? DEFAULT_HOST });
  const { host } = field;
  const place = host === null ? 'Your own server' : hostNameOf({ url: host });
  const address = isOwnServer ? (
    <ConnectTextField
      label="Address of your server"
      placeholder="gitlab.example.com"
      value={field.text}
      shouldFocus={host === null}
      hint={host !== null && !field.isSettled ? 'Press Enter to use it.' : null}
      onType={field.type}
      onSettle={field.settle}
    />
  ) : null;

  return (
    <TokenConnect<GitlabProof>
      tool="gitlab"
      owner="gitlab"
      words={{
        label: LABEL,
        noun: 'token',
        place,
        getTitle: 'Create a token in GitLab',
        getHelp: 'The name and the right are filled in.',
        gotTitle: 'Token created',
        openLabel: 'Open GitLab',
        weakTitle: "This token can read, but it can't open merge requests",
        weakHelp: 'To open a merge request, GitLab asks for api.',
        weakOpenLabel: need === 'write' ? 'Open GitLab with api' : 'Open GitLab with read_api',
        deniedHelp: 'GitLab asks for read_api, or for api to write too.',
        notFoundHelp: `No GitLab answers at ${place}.`,
        chooseTitle: '',
        chooseHelp: null,
      }}
      rights={CONNECT_SOURCES.gitlab[need].rights}
      pageUrl={host === null ? null : gitlabTokenPageOf({ host, need })}
      endedTitle={connect.endedTitle}
      previous={
        held === null
          ? null
          : {
              key: gitlabAccountKeyOf({ host: held.config.host, userId: held.config.userId }),
              name: held.config.username ?? held.config.userName,
              credentialId: held.credentialId,
            }
      }
      why={why}
      hasHead={hasHead}
      isFlat={isFlat}
      shouldTakeFocus={shouldTakeFocus}
      isElsewhere={connect.isElsewhere}
      fieldsKey={host ?? ''}
      hasFields={field.isSettled}
      fieldsOf={() => address}
      onPickSaved={(credential) => {
        field.fill({ text: credential.account });
        setIsOwnServer(credential.account === '');
      }}
      headAction={
        held === null && !isOwnServer ? (
          <Button
            size="sm"
            variant="quiet"
            onClick={() => {
              setIsOwnServer(true);
              field.fill({ text: '' });
            }}
          >
            My own server
          </Button>
        ) : null
      }
      address={address}
      more={
        need === 'read' ? (
          <Button size="sm" variant="quiet" onClick={() => setNeed('write')}>
            Let it open merge requests too
          </Button>
        ) : null
      }
      check={async ({ key }) => {
        if (host === null) {
          throw new Error('The address of the server is missing.');
        }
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
          isSameAccount:
            held !== null &&
            proof.accountKey ===
              gitlabAccountKeyOf({ host: held.config.host, userId: held.config.userId }),
          label: user.name,
          account: proof.host,
          config: {
            userName: user.name,
            userId: String(user.id),
            username: user.username,
            host: proof.host,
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
