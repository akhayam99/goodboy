import { useMemo, type ReactNode } from 'react';
import { Notice, PaneShell } from '@goodboy/ui';
import type { Agent, Session } from '@goodboy/types';
import { ChatView } from '../../../chat/components/ChatView';
import { EMPTY_ARRAY, useAppStore, useTranscript } from '../../../../store';
import { classifyAgent } from '../../agent-kind';
import { agentBriefOf } from './agentBriefOf';
import type { OpenTranscriptAt } from '../../../chat/openTranscriptAt';
import { AgentHeaderActions } from '../AgentHeaderActions';
import { useAgentInsertions } from './useAgentInsertions';
import { AgentPaneTitle } from './AgentPaneTitle';
import { AgentStoppedNotice } from './AgentStoppedNotice';
import { AgentDockLead } from './AgentDockLead';
import { AgentComposerNotice } from './AgentComposerNotice';
import { agentHeaderOmitOf } from './agentHeaderOmitOf';
import { useRewriterComposer } from '../../hooks/useRewriterComposer';
import { useMoveToAutoOpen } from '../../hooks/useMoveToAutoOpen';
import { useAutoChat } from '../../../auto/chat/useAutoChat';
import { useLeadCardReturn } from '../../hooks/useLeadCardReturn';
import { useAutoMembership } from '../../../auto/useAutoMembership';
import { useIsHeadFramed } from '../../hooks/useIsHeadFramed';
import { PageHeadFill } from '../PageHeadFill';
import { LeadHeadTail } from '../LeadHead/LeadHeadTail';
import { RunGraph } from '../LeadPage/RunGraph';
import { useRunView } from '../../hooks/useRunView';
import { AgentPageHead } from './AgentPageHead';
import { AgentHeadState } from './AgentHeadState';
import { headPlaceOf } from './headPlaceOf';
import { leadLinksOf } from './leadLinksOf';
import { LeadHeadState } from '../LeadPage/LeadHeadState';
import { LeadSteps } from '../LeadPage/LeadSteps';
import { RunHeadFacts } from '../LeadPage/RunHeadFacts';
import { LeadVoiceContext } from '../../../chat/leadVoiceContext';
import { TranscriptViewingContext } from '../../../chat/transcriptViewingContext';
import type { ActionViewing } from '../../../actions/types';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly isChatActive: boolean;
  readonly onBack: () => void;
  readonly context?: ReactNode;
};

const REWRITER_PLACEHOLDER = 'Tell History rewriter what to do next';

export const AgentDetailPane = ({ session, agent, isChatActive, onBack, context }: Props) => {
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
  const tasks = useAppStore((state) => state.sessionExternalTasks[session.id] ?? EMPTY_ARRAY);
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
  const leadTail = isLeadPage ? (
    <LeadHeadTail
      session={session}
      agent={agent}
      view={rootView}
      runView={runView}
      stop={autoChat.stop}
      onDeleted={onBack}
    />
  ) : null;
  const { tree, runGraph } = autoChat;
  const leadLinks = useMemo(
    () =>
      tree?.kind !== 'child' || runGraph === null
        ? undefined
        : leadLinksOf({
            sessionId: session.id,
            leadAgentId: tree.view.tree.rootAgentId,
            agentId: agent.id,
            graph: runGraph.graph,
          }),
    [agent.id, runGraph, session.id, tree],
  );
  const actions = isLeadPage ? (
    leadTail
  ) : (
    <AgentHeaderActions
      key={agent.id}
      agent={agent}
      sessionId={session.id}
      hasStateButton={false}
      omit={agentHeaderOmitOf()}
      links={leadLinks}
      onDeleted={onBack}
    />
  );
  const isAgentsShown =
    isLeadPage && runView.isAgents && rootView !== null && autoChat.runGraph !== null;
  const lead = (
    <>
      {context}
      {!isAgentsShown || autoChat.failure === null ? null : (
        <Notice
          tone="danger"
          placement="inline"
          role="alert"
          title={autoChat.failure.title}
          body={autoChat.failure.message}
        />
      )}
      {isDocked ? null : stoppedNotice}
    </>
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
          composerStop={autoChat.stop}
          decisions={autoChat.decisions}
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

  const head = (
    <AgentPageHead
      session={session}
      agent={agent}
      title={<AgentPaneTitle session={session} agent={agent} brief={brief} />}
      state={
        isLeadPage ? (
          <LeadHeadState session={session} agent={agent} />
        ) : (
          <AgentHeadState session={session} agent={agent} />
        )
      }
      actions={actions}
      place={headPlaceOf({ session, tasks, branch: isLeadPage ? null : (agent.branch ?? null) })}
      isLead={isLeadPage}
      steps={isLeadPage ? <LeadSteps sessionId={session.id} rootAgentId={agent.id} /> : null}
      {...(isAgentsShown &&
        rootView !== null && { facts: <RunHeadFacts session={session} view={rootView} /> })}
    />
  );

  return (
    <>
      <PageHeadFill>{head}</PageHeadFill>
      <PaneShell page="agent" scroll="self" lead={lead} {...(!isInHead && { header: head })}>
        {isAgentsShown && rootView !== null && autoChat.runGraph !== null ? (
          <RunGraph
            session={session}
            agent={agent}
            view={rootView}
            model={autoChat.runGraph}
            runView={runView}
            leadPhrase={autoChat.leadPhrase}
          />
        ) : (
          chat
        )}
      </PaneShell>
    </>
  );
};
