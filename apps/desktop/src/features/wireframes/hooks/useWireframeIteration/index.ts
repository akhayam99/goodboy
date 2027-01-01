import { useCallback, useEffect, useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { SessionId, WireframeArtifact } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { useAgentFiles, type AgentFiles } from '../../../../shared/hooks/useAgentFiles';
import { toAttachmentInputs } from '../../../attachments/pendingAttachment';
import type { WireframeChangeScope, WireframePickedNode } from '../../buildWireframeChangeRequest';
import type { WireframeDraft, WireframeDraftRequest } from '../../wireframeDraft';

const READY_OFFER_MS = 10_000;

type Params = {
  readonly sessionId: SessionId;
  readonly artifact: WireframeArtifact;
  readonly screen: Readonly<{ id: string; title: string }> | null;
};

export type WireframeIteration = Readonly<{
  ask: string;
  setAsk: (ask: string) => void;
  files: AgentFiles;
  picked: ReadonlyArray<WireframePickedNode>;
  pick: (node: WireframePickedNode) => void;
  unpick: (nodeId: string) => void;
  isPicking: boolean;
  setIsPicking: (isPicking: boolean) => void;
  scope: WireframeChangeScope;
  setScope: (scope: WireframeChangeScope) => void;
  draft: WireframeDraft | null;
  send: () => void;
  askAgain: () => void;
  dismiss: () => void;
  restore: (revision: number) => void;
  restoreError: string | null;
}>;

export const useWireframeIteration = ({
  sessionId,
  artifact,
  screen,
}: Params): WireframeIteration => {
  const draft = useAppStore((s) => s.wireframeDrafts[artifact.id] ?? null);
  const requestWireframeChange = useAppStore((s) => s.requestWireframeChange);
  const settleWireframeDraft = useAppStore((s) => s.settleWireframeDraft);
  const restoreArtifactRevision = useAppStore((s) => s.restoreArtifactRevision);
  const [ask, setAsk] = useState('');
  const files = useAgentFiles({ attach: 'files' });
  const [picked, setPicked] = useState<ReadonlyArray<WireframePickedNode>>([]);
  const [isPicking, setIsPicking] = useState(false);
  const [scope, setScope] = useState<WireframeChangeScope>('screen');
  const clearFiles = files.clear;
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const pick = useCallback((node: WireframePickedNode) => {
    setPicked((previous) =>
      previous.some((entry) => entry.nodeId === node.nodeId) ? previous : [...previous, node],
    );
  }, []);
  const unpick = useCallback((nodeId: string) => {
    setPicked((previous) => previous.filter((entry) => entry.nodeId !== nodeId));
  }, []);

  const submit = useCallback(
    (params: WireframeDraftRequest) => {
      setIsPicking(false);
      void requestWireframeChange({
        sessionId,
        artifact,
        screenTitle: screen?.id === params.screenId ? (screen?.title ?? null) : null,
        ...params,
      });
    },
    [artifact, requestWireframeChange, screen, sessionId],
  );

  const send = useCallback(() => {
    if (ask.trim().length === 0 || draft?.status === 'drafting') {
      return;
    }
    const request = { ask, scope, screenId: screen?.id ?? null, picked };
    void toAttachmentInputs(files.attachments).then((attachments) =>
      submit({ ...request, attachments }),
    );
  }, [ask, draft, files.attachments, picked, scope, screen, submit]);

  const askAgain = useCallback(() => {
    if (draft === null || draft.status !== 'failed') {
      return;
    }
    submit(draft);
  }, [draft, submit]);

  useEffect(() => {
    if (draft?.status !== 'ready') {
      return;
    }
    setAsk('');
    setPicked([]);
    clearFiles();
    const timer = window.setTimeout(
      () => settleWireframeDraft({ artifactId: artifact.id }),
      Math.max(0, draft.settledAt + READY_OFFER_MS - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [artifact.id, clearFiles, draft, settleWireframeDraft]);

  const restore = useCallback(
    (revision: number) => {
      setRestoreError(null);
      restoreArtifactRevision({ sessionId, artifact, revision }).catch((cause: unknown) =>
        setRestoreError(formatError(cause)),
      );
    },
    [artifact, restoreArtifactRevision, sessionId],
  );

  return {
    ask,
    setAsk,
    files,
    picked,
    pick,
    unpick,
    isPicking,
    setIsPicking,
    scope,
    setScope,
    draft,
    send,
    askAgain,
    dismiss: () => settleWireframeDraft({ artifactId: artifact.id }),
    restore,
    restoreError,
  };
};
