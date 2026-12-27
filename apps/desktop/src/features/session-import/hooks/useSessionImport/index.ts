import { useEffect, useState } from 'react';
import type { ImportedConversation } from '@goodboy/core/session-import';
import type { ProjectId, SessionId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { createLatestOnly } from '../../../../store/runtime/state-writes/latestOnly';
import { openSessionPlace } from '../../../home/openSessionPlace';
import { projectForCwd } from '../../projectForCwd';
import { readSessionFile } from '../../readSessionFile';
import { sessionImportErrorOf } from '../../sessionImportErrorOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly onDone: () => void;
};

export type EarlierImport =
  | { readonly kind: 'none' }
  | { readonly kind: 'unknown' }
  | { readonly kind: 'found'; readonly sessionId: SessionId };

export type SessionImportState =
  | { readonly step: 'choose'; readonly error: string | null }
  | { readonly step: 'reading'; readonly percent: number }
  | {
      readonly step: 'preview';
      readonly conversation: ImportedConversation;
      readonly earlier: EarlierImport;
      readonly projectId: ProjectId | null;
      readonly isFolderKnown: boolean;
      readonly isImporting: boolean;
      readonly error: string | null;
    };

type FileParams = {
  readonly file: File;
};

type ConversationParams = {
  readonly conversation: ImportedConversation;
};

type ProjectParams = {
  readonly projectId: ProjectId | null;
};

const READ_KEY = 'session-file';
const START: SessionImportState = { step: 'choose', error: null };

export const useSessionImport = ({ workspaceId, onDone }: Params) => {
  const [state, setState] = useState<SessionImportState>(START);
  const [latest] = useState(createLatestOnly);

  useEffect(() => () => latest.cancel({ key: READ_KEY }), [latest]);

  const earlierImportOf = async ({ conversation }: ConversationParams): Promise<EarlierImport> => {
    try {
      const sessionId = await useAppStore.getState().findImportedSession({
        workspaceId,
        tool: conversation.tool,
        sourceSessionId: conversation.sourceSessionId,
      });
      return sessionId === null ? { kind: 'none' } : { kind: 'found', sessionId };
    } catch {
      return { kind: 'unknown' };
    }
  };

  const chooseFile = async ({ file }: FileParams): Promise<void> => {
    const claim = latest.claim({ key: READ_KEY });
    setState({ step: 'reading', percent: 0 });
    try {
      const outcome = await readSessionFile({
        file,
        isCurrent: claim.isCurrent,
        onProgress: ({ percent }) => setState({ step: 'reading', percent }),
      });
      if (outcome.status === 'cancelled' || !claim.isCurrent()) {
        return;
      }
      if (outcome.status === 'refused') {
        setState({ step: 'choose', error: sessionImportErrorOf({ reason: outcome.reason }) });
        return;
      }
      const { conversation } = outcome;
      const earlier = await earlierImportOf({ conversation });
      if (!claim.isCurrent()) {
        return;
      }
      const project = projectForCwd({
        cwd: conversation.cwd,
        projects: useAppStore
          .getState()
          .projects.filter(
            (candidate) =>
              candidate.workspaceId === workspaceId && candidate.disconnectedAt === undefined,
          ),
      });
      setState({
        step: 'preview',
        conversation,
        earlier,
        projectId: project?.id ?? null,
        isFolderKnown: project !== null,
        isImporting: false,
        error: null,
      });
    } catch {
      if (claim.isCurrent()) {
        setState({ step: 'choose', error: "Couldn't read the file." });
      }
    }
  };

  const cancelReading = () => {
    latest.cancel({ key: READ_KEY });
    setState(START);
  };

  const pickProject = ({ projectId }: ProjectParams) =>
    setState((current) => (current.step === 'preview' ? { ...current, projectId } : current));

  const confirm = async (): Promise<void> => {
    if (state.step !== 'preview' || state.isImporting) {
      return;
    }
    setState({ ...state, isImporting: true, error: null });
    try {
      const { session } = await useAppStore.getState().importSession({
        workspaceId,
        projectId: state.projectId,
        conversation: state.conversation,
        returnToSessionId: useAppStore.getState().currentSessionId,
      });
      onDone();
      if (useAppStore.getState().currentWorkspaceId === workspaceId) {
        openSessionPlace({ sessionId: session.id });
      }
    } catch {
      setState({ ...state, isImporting: false, error: "Couldn't import the session." });
    }
  };

  const openEarlier = () => {
    if (state.step !== 'preview' || state.earlier.kind !== 'found') {
      return;
    }
    onDone();
    openSessionPlace({ sessionId: state.earlier.sessionId });
  };

  return { state, chooseFile, cancelReading, pickProject, confirm, openEarlier };
};
