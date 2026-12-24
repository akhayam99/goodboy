import { useMemo, type ReactNode } from 'react';
import { PaneShell } from '@goodboy/ui';
import type { Agent, Session } from '@goodboy/types';
import { ChatView } from '../../../chat/components/ChatView';
import { useAppStore, useTranscript } from '../../../../store';
import { classifyAgent } from '../../agent-kind';
import { agentBriefOf } from './agentBriefOf';
import type { OpenTranscriptAt } from '../../../chat/openTranscriptAt';
import { AgentHeaderActions } from '../AgentHeaderActions';
import { AgentHeader } from './AgentHeader';
import { useAgentInsertions } from './useAgentInsertions';
import { AgentPaneTitle } from './AgentPaneTitle';
import { AgentStoppedNotice } from './AgentStoppedNotice';
import { AgentDockLead } from './AgentDockLead';
import { AgentComposerNotice } from './AgentComposerNotice';
import { agentHeaderOmitOf } from './agentHeaderOmitOf';
import { useRewriterComposer } from '../../hooks/useRewriterComposer';
import { useMoveToAutoOpen } from '../../hooks/useMoveToAutoOpen';
import { useAutoChat } from '../../../auto/chat/useAutoChat';
import { useLeadCardReturn } from '../../../auto/chat/hooks/useLeadCardReturn';
import { useAutoMembership } from '../../../auto/useAutoMembership';
import { useIsHeadFramed } from '../../hooks/useIsHeadFramed';
import { PageHeadFill } from '../PageHeadFill';
import { LeadHeadTail } from '../LeadHead/LeadHeadTail';
import { RunGraph } from '../LeadPage/RunGraph';
import { useRunView } from '../../hooks/useRunView';
import { AgentAddressLine } from './AgentAddressLine';
import { AgentPageHead } from './AgentPageHead';
import { AgentStateBadge } from './AgentStateBadge';
import { LeadStateBadge } from './LeadStateBadge';
import { DockStopButton } from '../../../../shared/components/DockStopButton';
import { LeadVoiceContext } from '../../../chat/leadVoiceContext';
import { TranscriptViewingContext } from '../../../chat/transcriptViewingContext';
import type { ActionViewing } from '../../../actions/types';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly isChatActive: boolean;
  readonly onBack: () => void;
  readonly context?: ReactNode;
  readonly headOrigin?: ReactNode;
};

const REWRITER_PLACEHOLDER = 'Tell History rewriter what to do next';

export const AgentDetailPane = ({
  session,
  agent,
  isChatActive,
  onBack,
  context,
  headOrigin,
}: Props) => {
  const kindOverride = useAppStore((state) => state.agentKindOverride[agent.id] ?? null);
  const kind = classifyAgent({ agent, override: kindOverride });
  const rewriter = useRewriterComposer({
    sessionId: session.id,
    agentId: agent.id,
    isRewriter: kind === 'rewriter',
  });
  const isRewriterFinished = rewriter !== null && !rewriter.isLive;
  const autoChat = useAutoChat({ session, agent });
  const isAutoChild = autoChat.tree?.kind === 'child';
  const isAutoRoot = kind === 'auto';
  useLeadCardReturn({ agentId: agent.id, isLead: isAutoRoot });
  const membership = useAutoMembership({ sessionId: session.id, agentId: agent.id });
  const adoption = membership.adoption;
  const { isMoveOpen, setIsMoveOpen } = useMoveToAutoOpen({ agentId: agent.id });
  const openDrawer = useAppStore((state) => state.openDrawer);
  const isInHead = useIsHeadFramed();
  const events = useTranscript(agent.id);
  const viewing = useMemo<ActionViewing>(() => ({ kind: 'agent', id: agent.id }), [agent.id]);
  const briefLine = useMemo(() => agentBriefOf({ events }), [events]);
  const brief = autoChat.childTask ?? briefLine;
  const insertions = useAgentInsertions({
    session,
    agent,
    isAutoRoot,
    autoInsertions: autoChat.insertions,
  });

  const openTranscript: OpenTranscriptAt = ({ turn }) =>
    openDrawer({ kind: 'transcript', sessionId: session.id, payload: { agentId: agent.id, turn } });
  const hasComposer = !isRewriterFinished && adoption === null && !isMoveOpen;
  const isDocked = hasComposer && session.state.kind !== 'ended';
  const stoppedNotice = (
    <AgentStoppedNotice
      session={session}
      agent={agent}
      isAutoChild={isAutoChild}
      isDocked={isDocked}
    />
  );
  const isLeadPage = isAutoRoot;
  const runView = useRunView({ agentId: agent.id });
  const rootView = autoChat.tree?.kind === 'root' ? autoChat.tree.view : null;
  const headStop = isInHead ? autoChat.stop : null;
  const leadTail = isLeadPage ? (
    <LeadHeadTail
      session={session}
      agent={agent}
      view={rootView}
      stop={headStop}
      runView={runView}
      onDeleted={onBack}
    />
  ) : null;
  const actions = isLeadPage ? (
    leadTail
  ) : (
    <>
      {headStop === null ? null : <DockStopButton stop={headStop} />}
      <AgentHeaderActions
        key={agent.id}
        agent={agent}
        sessionId={session.id}
        hasStateButton={false}
        omit={agentHeaderOmitOf()}
        onDeleted={onBack}
      />
    </>
  );
  const lead = (
    <>
      {context}
      {isDocked ? null : stoppedNotice}
    </>
  );
  const title = (
    <AgentPaneTitle
      session={session}
      agent={agent}
      brief={brief}
      isInline={isInHead}
      isWrapping={isLeadPage}
    />
  );
  const chat = (
    <TranscriptViewingContext.Provider value={viewing}>
      <LeadVoiceContext.Provider value={isAutoRoot}>
        <ChatView
          session={session}
          agentId={agent.id}
          isActive={isChatActive}
          topInset="tight"
          mode="conversation"
          onOpenTranscript={openTranscript}
          composerStop={headStop === null ? autoChat.stop : { ...headStop, isButtonInHead: true }}
          isFailureOwned={autoChat.isFailureOwned}
          hasComposer={hasComposer}
          composerPlaceholder={
            rewriter?.isLive === true ? REWRITER_PLACEHOLDER : autoChat.composerPlaceholder
          }
          composerLead={
            <AgentDockLead
              session={session}
              agent={agent}
              autoDock={autoChat.dock}
              stopped={stoppedNotice}
              isDocked={isDocked}
              isTreeAtRest={isAutoRoot ? autoChat.isTreeAtRest : null}
            />
          }
          composerNotice={
            <AgentComposerNotice
              session={session}
              agent={agent}
              rewriter={rewriter}
              adoption={adoption}
              isMoveOpen={isMoveOpen}
              onCloseMove={() => setIsMoveOpen(false)}
            />
          }
          insertions={insertions}
        />
      </LeadVoiceContext.Provider>
    </TranscriptViewingContext.Provider>
  );

  const badge = isLeadPage ? (
    <LeadStateBadge session={session} agent={agent} />
  ) : isInHead ? (
    <AgentStateBadge session={session} agent={agent} />
  ) : null;

  return (
    <>
      <PageHeadFill>
        <AgentPageHead
          agent={agent}
          title={title}
          badge={badge}
          actions={actions}
          isWrapping={isLeadPage}
          address={
            autoChat.tree?.kind === 'child' && autoChat.runGraph !== null ? (
              <AgentAddressLine
                session={session}
                agent={agent}
                view={autoChat.tree.view}
                graph={autoChat.runGraph.graph}
              />
            ) : null
          }
          origin={headOrigin}
        />
      </PageHeadFill>
      <PaneShell
        page="agent"
        scroll="self"
        lead={lead}
        {...(!isInHead && {
          header: <AgentHeader title={title} badge={badge} actions={actions} />,
        })}
      >
        {isLeadPage && runView.isAgents && rootView !== null && autoChat.runGraph !== null ? (
          <RunGraph
            session={session}
            agent={agent}
            view={rootView}
            model={autoChat.runGraph}
            openKey={runView.openKey}
            storyAgentId={runView.storyAgentId}
            requestIndex={runView.requestIndex}
            onOpenKeyChange={runView.setOpenKey}
          />
        ) : (
          chat
        )}
      </PaneShell>
    </>
  );
};
