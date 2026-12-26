import type { SessionId } from '@goodboy/types';
import { levelGateOf } from '@goodboy/core/auto';
import type { TranscriptInsertion } from '../../../shared/types/transcriptInsertion';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { DecisionLine } from '../../decisions/decisionSurfaces';
import { dockPlanOf, type DockPlan } from '../dockPlanOf';
import { isPlanAnnouncedIn } from '../plan/approvedPlanReply';
import { planDiscardAskOf } from '../planDiscardAskOf';
import { planLineOf, type PlanLineEntry } from '../planLineOf';
import { LeadPlanDecision } from './LeadPlanDecision';
import { placedBeforeOf } from './placedBeforeOf';
import { planAuthorOf } from './planAuthorOf';
import { planAskedAtOf } from './planAskedAtOf';

type Params = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly onOpenArtifact: (artifactId: string) => void;
};

type ReplacedParams = {
  readonly view: AutoTreeView;
  readonly entry: PlanLineEntry;
};

const replacedOf = ({ view, entry }: ReplacedParams): ReadonlyArray<TranscriptInsertion> => {
  const id = entry.row.artifact.artifactId;
  const offset = entry.version - entry.row.revision;
  return Array.from({ length: entry.row.revision - 1 }, (_, index) => {
    const version = offset + index + 1;
    return {
      key: `plan:${id}:${version}`,
      beforeMs: placedBeforeOf({
        view,
        delegationId: planAuthorOf({ view, row: entry.row, revision: index + 1 })?.id ?? null,
        askedAtMs: planAskedAtOf({ view, row: entry.row, revision: index + 1 }),
      }),
      isAnnouncedIn: isPlanAnnouncedIn,
      node: (
        <DecisionLine
          id={`plan:${id}:${version}`}
          kind="gone"
          text={`Plan ${version}`}
          note={`replaced by plan ${version + 1}`}
        />
      ),
    };
  });
};

export const planInsertionsOf = ({
  sessionId,
  view,
  onOpenArtifact,
}: Params): ReadonlyArray<TranscriptInsertion> => {
  const isPlanFree =
    view.level !== undefined &&
    levelGateOf({ level: view.level, decision: { kind: 'permission', action: 'approvePlan' } }) ===
      'free';
  if (isPlanFree) {
    return [];
  }
  const docked = dockPlanOf({ view });
  return [...planLineOf({ view })].reverse().flatMap((entry) => {
    const { row, version } = entry;
    const id = `plan:${row.artifact.artifactId}`;
    const plan: DockPlan =
      docked?.row.artifact.artifactId === row.artifact.artifactId
        ? docked
        : { row, version, kind: 'settled' };
    return [
      ...replacedOf({ view, entry }),
      {
        key: id,
        beforeMs: placedBeforeOf({
          view,
          delegationId: planAuthorOf({ view, row })?.id ?? null,
          askedAtMs: planAskedAtOf({ view, row }),
        }),
        isAnnouncedIn: isPlanAnnouncedIn,
        node: entry.isSuperseded ? (
          <DecisionLine
            id={id}
            kind="gone"
            text={`Plan ${version}`}
            note={`replaced by plan ${version + 1}`}
          />
        ) : (
          <LeadPlanDecision
            id={id}
            sessionId={sessionId}
            plan={plan}
            discardAsk={planDiscardAskOf({ view, row })}
            isHeld={view.hold != null}
            onOpen={onOpenArtifact}
          />
        ),
      },
    ];
  });
};
