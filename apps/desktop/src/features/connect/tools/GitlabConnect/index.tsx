import { useState } from 'react';
import { Button, Input } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { gitlabTokenProof } from '../../../integrations/gitlab/gitlabTokenProof';
import { normalizeHostUrl } from '../../../integrations/shared/normalizeHostUrl';
import { checkKeyOf } from '../../checkKeyOf';
import { CONNECT_SOURCES } from '../../connectSources';
import { endedTitleOf } from '../../endedTitleOf';
import { gitlabProofOf, type GitlabProof } from '../../gitlabProofOf';
import { gitlabTokenPageOf } from '../../gitlabTokenPageOf';
import { useConnectedElsewhere } from '../../hooks/useConnectedElsewhere';
import { useToolBinding } from '../../hooks/useToolBinding';
import { hostNameOf } from '../../hostNameOf';
import { TokenConnect } from '../../TokenConnect';
import type { ToolConnectProps } from '../../toolConnectProps';
import { toolKeyOf } from '../../toolKeyOf';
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
  const { binding, status } = useToolBinding({ workspaceId, tool: 'gitlab' });
  const [held] = useState(binding?.provider === 'gitlab' ? binding : null);
  const isElsewhere = useConnectedElsewhere({ binding, status });
  const saveToolConnection = useAppStore((state) => state.saveToolConnection);
  const [need, setNeed] = useState(firstNeed);
  const [hostText, setHostText] = useState(held?.config.host ?? DEFAULT_HOST);
  const [isOwnServer, setIsOwnServer] = useState(false);
  const [endedTitle] = useState(() =>
    endedTitleOf({
      label: LABEL,
      noun: 'token',
      status,
      endsAt: held?.config.endsAt ?? null,
      nowMs: Date.now(),
    }),
  );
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
      endedTitle={endedTitle}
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
      isElsewhere={isElsewhere}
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
          <label className="flex min-w-0 max-w-[var(--form)] flex-col gap-1">
            <span className="text-ui text-foreground">Address of your server</span>
            <Input
              size="md"
              autoFocus
              placeholder="gitlab.example.com"
              value={hostText === DEFAULT_HOST ? '' : hostText}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              onChange={(event) => setHostText(event.target.value)}
            />
          </label>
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
        return saveToolConnection({
          workspaceId,
          provider: 'gitlab',
          key: toolKeyOf({
            key,
            isSameAccount: held !== null && held.config.userId === String(user.id),
            label: user.name,
            account: host,
          }),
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
