import { formatError } from '@goodboy/ui';
import type { AttachmentInput, ProjectId, Session, WorkspaceId } from '@goodboy/types';
import type { IssueCandidate } from '../../../features/integrations/fetchIssueCandidates';
import {
  AGENT_KIND_META,
  type AgentKind,
  type AgentKindRouting,
} from '../../../features/session/agent-kind';
import { discardUncreatedSession } from '../sessions/discardUncreatedSession';
import { branchChoiceInputOf } from './branchChoiceInputOf';
import { draftGoalText } from './draftGoalText';
import { framedTextOf } from '../../runtime/outsideText/framedTextOf';
import { OUTSIDE_LEAD } from '../../runtime/outsideText/OUTSIDE_LEAD';
import { loadOutsideGoal } from '../../runtime/outsideText/loadOutsideGoal';
import { outsideTextsOfIssues } from './outsideTextsOfIssues';
import { EMPTY_SESSION_DRAFT, type SessionDraft } from './state';
import type { GetFn, SetFn } from './types';

const SCOUT_DRAFT_TITLE = 'Scout the folder';

type SessionDraftRun = (session: Session) => Promise<void>;

export type SessionDraftMount = {
  readonly projectId: ProjectId | null;
  readonly reason: string;
};

type SessionDraftCheckout = {
  readonly existingBranch: string;
  readonly fallbackRef: string;
};

type SessionDraftThen =
  | { readonly kind: 'workflow-run'; readonly run: SessionDraftRun }
  | {
      readonly kind: 'agent';
      readonly agentKind: AgentKind;
      readonly prompt: string;
      readonly routing: AgentKindRouting | null;
    };

export type SessionDraftStart =
  | {
      readonly kind: 'task';
      readonly candidates: ReadonlyArray<IssueCandidate>;
      readonly title: string;
      readonly goal: string;
      readonly then?: SessionDraftThen;
      readonly mount?: SessionDraftMount;
      readonly checkout?: SessionDraftCheckout;
      readonly attachmentInputs?: ReadonlyArray<AttachmentInput>;
    }
  | {
      readonly kind: 'workflow-run';
      readonly goal: string;
      readonly run: SessionDraftRun;
    }
  | {
      readonly kind: 'scout';
      readonly agentKind: AgentKind;
      readonly focus: string;
      readonly prompt: string;
      readonly routing: AgentKindRouting | null;
      readonly attachmentInputs?: ReadonlyArray<AttachmentInput>;
    };

export type StartSessionFromDraftParams = {
  readonly workspaceId: WorkspaceId;
  readonly start: SessionDraftStart;
  readonly shouldKeepOtherText?: boolean;
};

type Seed = {
  readonly title: string;
  readonly goal: string;
};

type SeedParams = {
  readonly start: SessionDraftStart;
};

const seedOf = ({ start }: SeedParams): Seed => {
  switch (start.kind) {
    case 'task':
      return { title: start.title.trim(), goal: start.goal.trim() };
    case 'workflow-run': {
      const goal = start.goal.trim();
      return { title: draftGoalText({ text: goal }), goal };
    }
    case 'scout': {
      const goal = draftGoalText({ text: start.focus });
      const fallbackTitle =
        start.agentKind === 'scout'
          ? SCOUT_DRAFT_TITLE
          : `${AGENT_KIND_META[start.agentKind].label} the folder`;
      return { title: goal === '' ? fallbackTitle : goal, goal };
    }
    default: {
      const unreachable: never = start;
      return unreachable;
    }
  }
};

type SpawnStartAgentParams = {
  readonly get: GetFn;
  readonly session: Session;
  readonly agentKind: AgentKind;
  readonly prompt: string;
  readonly routing: AgentKindRouting | null;
};

const spawnStartAgent = async ({
  get,
  session,
  agentKind,
  prompt,
  routing,
}: SpawnStartAgentParams) => {
  const outside = await loadOutsideGoal({ get, sessionId: session.id });
  const said = framedTextOf({ text: prompt, texts: outside?.texts ?? [], bareLead: OUTSIDE_LEAD });
  await get().spawnAgent(session.id, {
    kindOverride: agentKind,
    initialPrompt: said.text,
    ...(said.text !== prompt && { ownWords: said.own }),
    focus: 'agent',
    ...(routing !== null && {
      provider: routing.provider,
      model: routing.model,
      effort: routing.effort,
    }),
  });
};

type LaunchParams = {
  readonly get: GetFn;
  readonly session: Session;
  readonly start: SessionDraftStart;
};

const launch = async ({ get, session, start }: LaunchParams): Promise<void> => {
  switch (start.kind) {
    case 'task':
      if (start.then?.kind === 'workflow-run') {
        await start.then.run(session);
        return;
      }
      if (start.then?.kind === 'agent') {
        await spawnStartAgent({
          get,
          session,
          agentKind: start.then.agentKind,
          prompt: start.then.prompt,
          routing: start.then.routing,
        });
        return;
      }
      return;
    case 'workflow-run':
      await start.run(session);
      return;
    case 'scout':
      await spawnStartAgent({
        get,
        session,
        agentKind: start.agentKind,
        prompt: start.prompt,
        routing: start.routing,
      });
      return;
    default: {
      const unreachable: never = start;
      return unreachable;
    }
  }
};

type TextLeftParams = {
  readonly draft: SessionDraft;
  readonly shouldKeepOtherText: boolean;
};

const textLeftOf = ({ draft, shouldKeepOtherText }: TextLeftParams): Partial<SessionDraft> => ({
  ...(draft.outsideTexts.length > 0 && { outsideTexts: draft.outsideTexts }),
  ...(draft.heldGoal !== '' && { workflowGoal: draft.heldGoal }),
  ...(shouldKeepOtherText && draft.agentPrompt !== '' && { agentPrompt: draft.agentPrompt }),
  ...(shouldKeepOtherText && draft.autoGoal !== '' && { autoGoal: draft.autoGoal }),
});

const runStart = (set: SetFn, get: GetFn) => {
  return async ({
    workspaceId,
    start,
    shouldKeepOtherText = false,
  }: StartSessionFromDraftParams): Promise<Session> => {
    const draft = get().sessionDrafts[workspaceId] ?? EMPTY_SESSION_DRAFT;
    const { title, goal } = seedOf({ start });
    const candidates = start.kind === 'task' ? start.candidates : [];
    const mount = start.kind === 'task' ? (start.mount ?? null) : null;
    const picked = get().sessionDrafts[workspaceId]?.projectIds ?? [];
    const projectId = mount === null ? (picked[0] ?? null) : mount.projectId;
    const additionalProjectIds = picked.filter((id) => id !== projectId);
    const checkout = start.kind === 'task' ? (start.checkout ?? null) : null;
    const choiceInput =
      checkout === null
        ? branchChoiceInputOf({
            choice: get().sessionDrafts[workspaceId]?.branchChoice ?? null,
            projectId,
          })
        : {};
    const attachmentInputs = start.kind === 'workflow-run' ? [] : (start.attachmentInputs ?? []);
    const outsideTexts = [...draft.outsideTexts, ...outsideTextsOfIssues({ issues: candidates })];
    const { session } = await get().createSession({
      workspaceId,
      shouldPickFolders: true,
      ...(attachmentInputs.length > 0 && { attachmentInputs }),
      goal: goal === '' ? title : goal,
      title,
      ...(outsideTexts.length > 0 && { outsideTexts }),
      omitGoalSlot: goal === '',
      ...(projectId !== null && { projectId }),
      ...(projectId !== null && mount !== null && { projectReason: mount.reason }),
      ...(projectId !== null && additionalProjectIds.length > 0 && { additionalProjectIds }),
      ...(checkout !== null && {
        existingBranch: checkout.existingBranch,
        fallbackRef: checkout.fallbackRef,
      }),
      ...choiceInput,
      ...(candidates.length > 0 && {
        externalTasks: candidates.map((candidate) => ({
          provider: candidate.provider,
          externalId: candidate.externalId,
          identifier: candidate.identifier,
          url: candidate.url,
          title: candidate.title,
        })),
      }),
    });
    set({ openSessionDraftWorkspaceId: null });
    try {
      await launch({ get, session, start });
    } catch (error) {
      await discardUncreatedSession({ set, sessionId: session.id });
      set({ openSessionDraftWorkspaceId: workspaceId });
      throw error;
    }
    get().discardSessionDraft({ workspaceId });
    const left = textLeftOf({ draft, shouldKeepOtherText });
    if (Object.keys(left).length > 0) {
      get().patchSessionDraft({ workspaceId, patch: left });
    }
    set({ goodboyNamedSessionId: session.id });
    return session;
  };
};

export const startSessionFromDraft = (set: SetFn, get: GetFn) => {
  const run = runStart(set, get);
  const inflight = new Map<WorkspaceId, Promise<Session>>();
  return (params: StartSessionFromDraftParams): Promise<Session> => {
    const { workspaceId } = params;
    const running = inflight.get(workspaceId);
    if (running !== undefined) {
      return running;
    }
    get().patchSessionDraft({ workspaceId, patch: { isStarting: true, startError: null } });
    const started = run(params)
      .catch((error: unknown) => {
        get().patchSessionDraft({
          workspaceId,
          patch: { isStarting: false, startError: formatError(error) },
        });
        throw error;
      })
      .finally(() => {
        inflight.delete(workspaceId);
      });
    inflight.set(workspaceId, started);
    return started;
  };
};
