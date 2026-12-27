import { Button, ICON_SIZE, cn, tintClasses } from '@goodboy/ui';
import { brandId, type ArtifactId, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { countNoun } from '../../../../shared/utils/countNoun';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { openArtifactPage } from '../../../artifacts/openArtifactPage';
import { branchTabPlaceOf } from '../../../branch/branchTabPlaceOf';
import { mountChangesPlaceOf } from '../../../branch/mountChangesPlaceOf';
import { pullRequestStateToneOf } from '../../../branch/pullRequestStateToneOf';
import { pullRequestStateWordOf } from '../../../branch/pullRequestStateWordOf';
import { openTarget } from '../../../open/openTarget';
import type { OpenClick } from '../../../open/types';
import { DiffTotals } from './DiffTotals';
import type { WorkFiles, WorkRequest, WorkResults } from '../../work/workTypes';

type Props = {
  readonly sessionId: SessionId;
  readonly results: WorkResults;
};

type RequestParams = {
  readonly request: WorkRequest;
  readonly event: OpenClick;
};

type FilesParams = {
  readonly files: WorkFiles;
};

const DiffIcon = CONCEPT_ICONS.diff;

export const WorkEntryResults = ({ sessionId, results }: Props) => {
  const { requests, files, artifacts, isPushed } = results;
  const openRequest = ({ request, event }: RequestParams) => {
    if (request.mountId !== null) {
      useAppStore.getState().navigate({
        to: branchTabPlaceOf({ sessionId, mountId: request.mountId, tab: 'pr' }),
      });
      return;
    }
    if (request.url !== null) {
      void openTarget({
        target: { kind: 'web', url: request.url },
        sessionId,
        event,
        place: 'outside',
      });
    }
  };
  const openFiles = ({ files: { agentId } }: FilesParams) => {
    const state = useAppStore.getState();
    const mountId =
      (state.sessionPhaseRuns[sessionId] ?? []).find((agent) => agent.id === agentId)?.mountId ??
      null;
    state.navigate({ to: mountChangesPlaceOf({ state, sessionId, mountId }) });
  };
  return (
    <>
      {requests.map((request) => {
        const {
          icon: Icon,
          iconClass,
          tone,
        } = pullRequestStateToneOf({
          state: request.state ?? 'none',
        });
        const word = pullRequestStateWordOf({ state: request.state ?? 'none' });
        return (
          <Button
            key={request.url ?? request.label}
            variant="secondary"
            size="sm"
            intent={actionIntentOf({ verb: 'open' })}
            onClick={(event) => openRequest({ request, event })}
          >
            <Icon size={ICON_SIZE.row} aria-hidden className={cn(iconClass)} />
            <span className="tabular-nums">{request.label}</span>
            {word === null ? null : <span className={tintClasses(tone).text}>{word}</span>}
          </Button>
        );
      })}
      {files === null ? null : (
        <Button
          variant="secondary"
          size="sm"
          intent={actionIntentOf({ verb: 'open' })}
          onClick={() => openFiles({ files })}
        >
          <DiffIcon size={ICON_SIZE.row} aria-hidden />
          <span className="tabular-nums">{countNoun({ count: files.count, one: 'file' })}</span>
          {files.added === null || files.removed === null ? null : (
            <DiffTotals added={files.added} removed={files.removed} />
          )}
        </Button>
      )}
      {artifacts.map((artifact) => {
        const Icon = CONCEPT_ICONS[artifact.kind];
        return (
          <Button
            key={artifact.id}
            variant="secondary"
            size="sm"
            intent={actionIntentOf({ verb: 'open' })}
            className="max-w-75"
            onClick={() =>
              openArtifactPage({
                sessionId,
                artifactId: brandId<ArtifactId>({ value: artifact.id }),
              })
            }
          >
            <Icon size={ICON_SIZE.row} aria-hidden />
            <span className="min-w-0 truncate">{artifact.title}</span>
          </Button>
        );
      })}
      {isPushed && requests.length === 0 ? (
        <span className="text-meta text-muted-foreground">Pushed</span>
      ) : null}
    </>
  );
};
