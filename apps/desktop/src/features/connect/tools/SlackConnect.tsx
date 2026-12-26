import { useState } from 'react';
import { Button } from '@goodboy/ui';
import { configFromSlackConnection } from '../../../store/slices/integrations/configFromSlackConnection';
import { buildSlackManifestUrl } from '../../integrations/slack/slackAppManifest';
import { slackTokenProof, type SlackTokenProof } from '../../integrations/slack/slackTokenProof';
import { checkKeyOf } from '../checkKeyOf';
import type { ConnectNeed } from '../connectNeed';
import type { ConnectFact, ConnectProof } from '../connectProof';
import { CONNECT_SOURCES } from '../connectSources';
import { useToolConnect } from '../hooks/useToolConnect';
import { TokenConnect } from '../TokenConnect';
import type { ToolConnectProps } from '../toolConnectProps';

type SlackProof = ConnectProof & {
  readonly found: SlackTokenProof;
};

type ProofParams = {
  readonly found: SlackTokenProof;
  readonly need: ConnectNeed;
};

const LABEL = 'Slack';

const slackProofOf = ({ found, need }: ProofParams): SlackProof => {
  const { connection, scopes } = found;
  const canRead = scopes === null || scopes.includes('channels:history');
  const canWrite = scopes === null || scopes.includes('chat:write');
  const facts: ReadonlyArray<ConnectFact> =
    scopes === null
      ? [{ isAllowed: false, text: "Slack doesn't say what this token can do" }]
      : [
          { isAllowed: canRead, text: 'Can read the public channels you joined' },
          canWrite
            ? { isAllowed: true, text: 'Can reply and react as you' }
            : { isAllowed: false, text: "Can't reply yet" },
        ];
  return {
    who: connection.userName,
    name: connection.userName,
    where: connection.teamName,
    accountKey: `${connection.teamId}:${connection.userId}`,
    facts,
    items: [],
    endsAt: null,
    isEnough: canRead && (need === 'read' || canWrite),
    canRead,
    found,
  };
};

export const SlackConnect = ({
  workspaceId,
  need: firstNeed,
  why,
  hasHead,
  isFlat,
  shouldTakeFocus,
  onDone,
  onClose,
}: ToolConnectProps) => {
  const connect = useToolConnect({ workspaceId, tool: 'slack', label: LABEL, noun: 'token' });
  const held = connect.held?.provider === 'slack' ? connect.held : null;
  const [need, setNeed] = useState(firstNeed);
  const source = CONNECT_SOURCES.slack;
  const { rights } = source[need];
  const heldKey = held === null ? null : `${held.config.teamId}:${held.config.userId}`;

  return (
    <TokenConnect<SlackProof>
      tool="slack"
      owner="slack"
      words={{
        label: LABEL,
        noun: 'token',
        place: 'slack.com',
        getTitle: 'Create your Goodboy app in Slack',
        getHelp: 'Install it, then copy the User OAuth Token.',
        gotTitle: 'App created',
        openLabel: 'Open Slack',
        weakTitle: "This token can read, but it can't reply",
        weakHelp: 'To reply, Slack asks for chat:write.',
        weakOpenLabel: 'Open Slack with chat:write',
        deniedHelp: 'Slack asks for channels:history.',
        notFoundHelp: 'Slack found no workspace for it.',
        chooseTitle: '',
        chooseHelp: null,
      }}
      rights={rights}
      pageUrl={
        buildSlackManifestUrl({ userScopes: rights.map((right) => right.id) }) ?? source.pageUrl
      }
      endedTitle={connect.endedTitle}
      previous={
        held === null || heldKey === null
          ? null
          : {
              key: heldKey,
              name: held.config.userName ?? held.config.teamName,
              credentialId: held.credentialId,
            }
      }
      why={why}
      hasHead={hasHead}
      isFlat={isFlat}
      shouldTakeFocus={shouldTakeFocus}
      isElsewhere={connect.isElsewhere}
      more={
        need === 'read' ? (
          <Button size="sm" variant="quiet" onClick={() => setNeed('write')}>
            Let it reply too
          </Button>
        ) : null
      }
      check={async ({ key }) => {
        const { credentialId, secret } = checkKeyOf({ key });
        return slackProofOf({
          found: await slackTokenProof({ credentialId, userToken: secret }),
          need,
        });
      }}
      save={({ key, proof }) => {
        const { connection } = proof.found;
        const isSameAccount = heldKey === proof.accountKey;
        const fresh = configFromSlackConnection({ connection });
        return connect.save({
          key,
          isSameAccount,
          label: connection.userName,
          account: connection.teamName,
          config:
            held !== null && isSameAccount
              ? { ...held.config, teamName: fresh.teamName, userName: fresh.userName }
              : fresh,
        });
      }}
      onDone={onDone}
      onClose={onClose}
    />
  );
};
