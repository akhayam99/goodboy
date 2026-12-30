import type { SlackIntegrationBinding } from '@goodboy/types';
import { useState } from 'react';
import { IntegrationGlyph } from '../../../../shared/components/IntegrationGlyph';
import { useAppStore } from '../../../../store';
import { configFromSlackConnection } from '../../../../store/slices/integrations/configFromSlackConnection';
import { checkKeyOf } from '../../checkKeyOf';
import { connectFailureOf } from '../../connectFailureOf';
import { ConnectFrame } from '../../ConnectFrame';
import { CONNECT_SOURCES } from '../../connectSources';
import { useToolConnect } from '../../hooks/useToolConnect';
import { TokenConnect } from '../../TokenConnect';
import type { TokenWords } from '../../TokenConnect/tokenWords';
import type { ToolConnectProps } from '../../toolConnectProps';
import { openLink } from '../../../open/openLink';
import { buildSlackManifestUrl } from '../../../integrations/slack/slackAppManifest';
import type { SlackAct } from '../../../integrations/slack/slackRefusalTypes';
import { slackTokenProof } from '../../../integrations/slack/slackTokenProof';
import { SlackChannelPicker } from '../../../integrations/slack/connect/SlackChannelPicker';
import { SLACK_CHOICES, type SlackChoice } from '../../../integrations/slack/connect/slackChoices';
import { slackProofOf, type SlackProof } from '../../../integrations/slack/connect/slackProofOf';
import { slackScopesOf } from '../../../integrations/slack/connect/slackScopesOf';
import { SlackChoices } from './SlackChoices';
import { SlackPasteHelp } from './SlackPasteHelp';

type ChosenParams = {
  readonly chosen: ReadonlySet<SlackChoice>;
};

const LABEL = 'Slack';
const PLACE = 'slack.com';
const WEAK_WORDS = {
  reply: {
    weakTitle: "This key can read, but it can't reply",
    weakHelp: 'To reply, Slack asks for chat:write.',
    weakOpenLabel: 'Open Slack with chat:write',
  },
  react: {
    weakTitle: "This key can't add reactions",
    weakHelp: 'To react, Slack asks for reactions:write.',
    weakOpenLabel: 'Open Slack with reactions:write',
    weakKeepLabel: 'Keep it without reactions',
  },
} as const satisfies Readonly<Record<SlackAct, Partial<TokenWords>>>;
const EVERY_CHOICE: ReadonlySet<SlackChoice> = new Set(SLACK_CHOICES.map(({ id }) => id));
const NO_CHOICE: ReadonlySet<SlackChoice> = new Set();

const pageUrlOf = ({ chosen }: ChosenParams): string =>
  buildSlackManifestUrl({ userScopes: slackScopesOf({ chosen }) }) ?? CONNECT_SOURCES.slack.pageUrl;

export const SlackConnect = ({
  workspaceId,
  need,
  act = 'reply',
  why,
  hasHead,
  isFlat,
  shouldTakeFocus,
  onDone,
  onClose,
}: ToolConnectProps) => {
  const connect = useToolConnect({ workspaceId, tool: 'slack', label: LABEL, noun: 'key' });
  const held = connect.held?.provider === 'slack' ? connect.held : null;
  const slack = useAppStore(
    (state) =>
      state.workspaceIntegrations[workspaceId]?.find(
        (binding): binding is SlackIntegrationBinding => binding.provider === 'slack',
      ) ?? null,
  );
  const quietTeamCalls = useAppStore((state) => state.quietTeamCalls);
  const [chosen, setChosen] = useState(EVERY_CHOICE);
  const [reads, setReads] = useState<string | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const heldKey = held === null ? null : `${held.config.teamId}:${held.config.userId}`;

  if (isPicking && slack !== null) {
    return (
      <ConnectFrame
        label={LABEL}
        glyph={<IntegrationGlyph provider="slack" />}
        why={why ?? PLACE}
        hasHead={hasHead}
        isFlat={isFlat}
        onClose={onClose}
        steps={[
          { id: 'get', status: 'done', title: 'App created' },
          { id: 'bring', status: 'done', title: 'Checked and saved', help: reads },
          {
            id: 'channels',
            status: 'current',
            title: 'Which channels do you want to read here?',
            body: <SlackChannelPicker workspaceId={workspaceId} slack={slack} onPicked={onDone} />,
          },
        ]}
      />
    );
  }

  return (
    <TokenConnect<SlackProof>
      tool="slack"
      owner="slack"
      words={{
        label: LABEL,
        noun: 'key',
        place: PLACE,
        getTitle: 'Slack makes a private app for you',
        getHelp: 'Only you use it.',
        gotTitle: 'App created',
        openLabel: 'Create it in Slack',
        ...WEAK_WORDS[act],
        deniedHelp: 'Your admin has to say yes. You can go on with public channels.',
        cantReadHelp: 'Slack asks for channels:history.',
        proofTitle: 'Choose your channels',
        notFoundHelp: 'Slack found no workspace for it.',
        chooseTitle: '',
        chooseHelp: null,
      }}
      rights={[]}
      pageUrl={pageUrlOf({ chosen })}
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
      address={<SlackChoices chosen={chosen} onChoose={setChosen} />}
      picture={
        <SlackPasteHelp
          onPublicOnly={() => {
            setChosen(NO_CHOICE);
            openLink({
              url: pageUrlOf({ chosen: NO_CHOICE }),
              sessionId: null,
              place: 'outside',
            });
          }}
        />
      }
      check={async ({ key }) => {
        const { credentialId, secret } = checkKeyOf({ key });
        try {
          const found = await slackTokenProof({ credentialId, userToken: secret });
          return slackProofOf({ found, need, act });
        } catch (error: unknown) {
          if (connectFailureOf({ error }).kind === 'denied') {
            setChosen(NO_CHOICE);
          }
          throw error;
        }
      }}
      save={async ({ key, proof }) => {
        const { connection } = proof.found;
        const isSameAccount = heldKey === proof.accountKey;
        const fresh = configFromSlackConnection({ connection });
        await connect.save({
          key,
          isSameAccount,
          label: connection.userName,
          account: connection.teamName,
          config:
            held !== null && isSameAccount
              ? { ...held.config, teamName: fresh.teamName, userName: fresh.userName }
              : fresh,
        });
        setReads(proof.reads);
        if (!isSameAccount) {
          await quietTeamCalls({ workspaceId });
        }
      }}
      onDone={() => {
        const hasAnswered =
          slack !== null &&
          slack.config.isToldWhenNamed !== undefined &&
          slack.config.followedChannels.length > 0;
        if (slack === null || hasAnswered) {
          onDone();
          return;
        }
        setIsPicking(true);
      }}
      onClose={onClose}
    />
  );
};
