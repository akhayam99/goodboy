import { formatError } from '@goodboy/ui';
import type { ArtifactId, ReportArtifact, SessionId } from '@goodboy/types';
import { listArtifactsForSession } from '../../../features/artifacts/artifacts';
import { regenerateRequestOf } from '../../../features/reports/regenerateRequestOf';
import { sessionReads } from '../../runtime/state-writes/sessionReads';
import { throwIfRefused } from '../turn/refusal/throwIfRefused';
import type { SliceDeps } from '../../slice-types';
import type { SetFn } from './types';

export type RegenerateSessionReportParams = {
  readonly sessionId: SessionId;
  readonly artifact: ReportArtifact;
  readonly hint: string;
};

export type RegenerateOutcome =
  | { readonly kind: 'done'; readonly fromRevision: number; readonly toRevision: number }
  | { readonly kind: 'dropped' }
  | { readonly kind: 'stopped' }
  | { readonly kind: 'failed'; readonly message: string };

const GONE_LINE = 'This report is no longer there.';
const NOT_SENT_LINE = 'The agent did not send a new report.';
const stoppedReports = new Set<ArtifactId>();

type SyncParams = {
  readonly set: SetFn;
  readonly sessionId: SessionId;
};

const syncArtifacts = async ({ set, sessionId }: SyncParams) => {
  const read = sessionReads.artifacts({ sessionId });
  const artifacts = await listArtifactsForSession(sessionId);
  if (read.isCurrent()) {
    set((state) => ({ sessionArtifacts: { ...state.sessionArtifacts, [sessionId]: artifacts } }));
  }
  return artifacts;
};

export const regenerateSessionReport = ({ set, get }: SliceDeps) => {
  return async ({
    sessionId,
    artifact,
    hint,
  }: RegenerateSessionReportParams): Promise<RegenerateOutcome> => {
    stoppedReports.delete(artifact.id);
    try {
      const before = (await syncArtifacts({ set, sessionId })).find(
        (entry) => entry.id === artifact.id,
      );
      if (before === undefined) {
        return { kind: 'failed', message: GONE_LINE };
      }
      if (before.revision !== artifact.revision) {
        return { kind: 'dropped' };
      }
      throwIfRefused({
        result: await get().sendTurn({
          sessionId,
          agentId: artifact.agentId,
          content: regenerateRequestOf({
            title: before.title,
            sourceText: before.sourceText,
            hint,
          }),
          userText:
            hint.trim() === '' ? 'Regenerate the report' : `Regenerate the report: ${hint.trim()}`,
        }),
      });
      const after = (await syncArtifacts({ set, sessionId })).find(
        (entry) => entry.id === artifact.id,
      );
      if (after !== undefined && after.revision > artifact.revision) {
        return { kind: 'done', fromRevision: artifact.revision, toRevision: after.revision };
      }
      if (stoppedReports.has(artifact.id)) {
        return { kind: 'stopped' };
      }
      return { kind: 'failed', message: NOT_SENT_LINE };
    } catch (cause) {
      if (stoppedReports.has(artifact.id)) {
        return { kind: 'stopped' };
      }
      return { kind: 'failed', message: formatError(cause) };
    }
  };
};

type StopParams = {
  readonly sessionId: SessionId;
  readonly artifact: ReportArtifact;
};

export const stopSessionReport = ({ get }: SliceDeps) => {
  return async ({ sessionId, artifact }: StopParams): Promise<void> => {
    stoppedReports.add(artifact.id);
    await get().cancelCurrentTurn(sessionId, artifact.agentId, 'user');
  };
};
