import { useEffect, useMemo, useState } from 'react';
import { Notice, PaneShell } from '@goodboy/ui';
import type { SlackIntegrationBinding, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { RecordHeader } from '../../../../shared/components/StudioDetail/RecordHeader';
import type { RecordFrame } from '../../../../shared/components/StudioDetail/RecordActions/types';
import { recordByline, resolveFacts, slackThreadFields } from '../../../../shared/detail-fields';
import { RecordProperties } from '../../../../shared/components/StudioDetail/RecordProperties';
import { RecordSections } from '../../../../shared/components/StudioDetail/RecordSections';
import { slackGetPermalink, type SlackMessage } from '../client';
import { buildThreadProperties } from '../buildThreadProperties';
import { slackChannelNames, slackUserNames } from '../nameMaps';
import { slackThreadTitle } from '../threadFormulas';
import { useConversationPane } from '../../../../shared/components/Conversation/useConversationPane';
import type { ConversationSource } from '../../../../shared/components/Conversation/types';
import { SLACK_THREAD_CAPABILITIES, slackConversation } from '../slackConversation';
import { useSlackEmoji } from '../../../../shared/hooks/useSlackEmoji';
import type { SlackEmojiTable } from '../../../../shared/slackEmoji/slackEmojiOf';
import { SlackKeyNotice } from '../SlackKeyNotice';
import { slackKeyFixOf } from '../slackKeyFixOf';
import { ThreadReactions } from '../ThreadReactions';
import { useSlackDraft } from '../useSlackDraft';
import { useSlackThread } from '../useSlackThread';
import { useSlackThreadActions } from '../useSlackThreadActions';
import { SlackThreadDraft } from './SlackThreadDraft';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly channelId: string;
  readonly threadTs: string;
  readonly fallbackChannelName: string;
  readonly isTalk?: boolean;
  readonly fallbackMessage: SlackMessage | null;
  readonly fallbackUrl?: string | null;
  readonly frame?: RecordFrame | null;
};

const NO_EMOJI: SlackEmojiTable = new Map();

export const SlackThreadDetail = ({
  workspaceId,
  channelId,
  threadTs,
  fallbackChannelName,
  isTalk = false,
  fallbackMessage,
  fallbackUrl = null,
  frame = null,
}: Props) => {
  const [permalink, setPermalink] = useState<string | null>(fallbackUrl);
  const isEnabled = channelId !== '' && threadTs !== '';
  const thread = useSlackThread({ workspaceId, channelId, threadTs, isEnabled });
  const actions = useSlackThreadActions({ workspaceId, channelId, threadTs, isEnabled });
  const emoji = useSlackEmoji() ?? NO_EMOJI;
  const draft = useSlackDraft({ workspaceId, channelId, threadTs });

  useEffect(() => {
    setPermalink(fallbackUrl);
    if (!isEnabled) {
      return;
    }
    let isCurrent = true;
    void slackGetPermalink({ workspaceId, channelId, messageTs: threadTs })
      .then((url) => {
        if (isCurrent) {
          setPermalink(url);
        }
      })
      .catch(() => undefined);
    return () => {
      isCurrent = false;
    };
  }, [workspaceId, channelId, threadTs, fallbackUrl, isEnabled]);

  const selfUserId = useAppStore(
    (state) =>
      (state.workspaceIntegrations[workspaceId] ?? []).find(
        (integration): integration is SlackIntegrationBinding => integration.provider === 'slack',
      )?.config.userId ?? null,
  );
  const users = thread.users;
  const isNamedBySlack = !isTalk && thread.channelName !== channelId;
  const channelName = isNamedBySlack ? thread.channelName : fallbackChannelName;
  const place = isTalk ? channelName : `#${channelName}`;
  const messages =
    thread.messages.length > 0 ? thread.messages : fallbackMessage == null ? [] : [fallbackMessage];
  const userNames = useMemo(() => slackUserNames({ users }), [users]);
  const threadProperties = useMemo(
    () => buildThreadProperties({ channelName, messages, userNames, selfUserId }),
    [channelName, messages, userNames, selfUserId],
  );
  const facts = useMemo(
    () => resolveFacts({ registry: slackThreadFields, entity: threadProperties }),
    [threadProperties],
  );
  const opener = threadProperties.participants[0] ?? null;
  const byline = recordByline({
    lead:
      opener == null ? null : isTalk ? `Started by ${opener}` : `Started by ${opener} in ${place}`,
    iso: threadProperties.lastActivityAt,
  });
  const channels = thread.channels;
  const reply = actions.reply;
  const react = actions.react;
  const isWriting = actions.isWriting;
  const source = useMemo<ConversationSource>(() => {
    const byTs = new Map(messages.map((message) => [message.ts, message]));
    return {
      toolLabel: 'Slack',
      threads: slackConversation({
        messages,
        usersById: new Map(users.map((user) => [user.id, user])),
        userNames,
        channelNames: slackChannelNames({ channels }),
        emoji,
      }),
      capabilities: SLACK_THREAD_CAPABILITIES,
      isLoading: thread.isLoading,
      error: thread.error,
      onRetry: thread.refetch,
      onPost: reply == null ? null : ({ body }) => reply(body),
      onResolve: null,
      resolveError: null,
      footnote: null,
      composerNote: 'Sent as plain text, posted as you in Slack.',
      renderMessageFooter: (message) => {
        const original = byTs.get(message.id);
        if (original == null) {
          return null;
        }
        return (
          <ThreadReactions
            messageTs={original.ts}
            reactions={original.reactions}
            selfUserId={selfUserId}
            userNames={userNames}
            emoji={emoji}
            isDisabled={isWriting || react === null}
            onPress={(press) => react?.(press)}
          />
        );
      },
    };
  }, [
    messages,
    users,
    userNames,
    channels,
    thread.isLoading,
    thread.error,
    thread.refetch,
    reply,
    react,
    isWriting,
    emoji,
    selfUserId,
  ]);
  const conversation = useConversationPane({ source, resetKey: `${channelId}:${threadTs}` });
  const rootText = messages[0]?.text ?? '';
  const title = slackThreadTitle({ text: rootText });

  return (
    <PaneShell
      scroll="body"
      dock={conversation.composer}
      header={
        <RecordHeader
          provider="slack"
          identifier={place}
          title={title !== '' ? title : place}
          byline={byline}
          facts={<RecordProperties facts={facts} />}
          frame={frame}
          externalRef={
            permalink != null && permalink !== '' ? { url: permalink, label: 'thread' } : null
          }
        />
      }
    >
      {draft === null ? null : <SlackThreadDraft key={draft.id} draft={draft} />}
      <SlackKeyNotice
        workspaceId={workspaceId}
        refusal={actions.refusal}
        onDone={actions.forgetRefusal}
      />
      {actions.refusal === null || slackKeyFixOf({ refusal: actions.refusal }) !== null ? null : (
        <Notice
          tone="danger"
          placement="inline"
          title="Slack didn't take the reaction"
          body={actions.refusal.text}
        />
      )}
      <RecordSections sections={[conversation.section]} />
    </PaneShell>
  );
};
