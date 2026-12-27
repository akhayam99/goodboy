import { ARTIFACT_KIND_MARKER_LABEL } from '../../../artifacts/artifactPresentation';
import type {
  TimelineArtifactEntry,
  TimelineLearningEntry,
  TimelinePlanEntry,
} from '../buildTimelineGroups';
import type { SpineEvent } from '../sessionSpineTypes';
import { spineEventOf } from './spineEventOf';

export type OutputEntry = TimelinePlanEntry | TimelineArtifactEntry | TimelineLearningEntry;

type Params = {
  readonly runId: string;
  readonly output: OutputEntry;
};

export const outputEventOf = ({ runId, output }: Params): SpineEvent => {
  if (output.kind === 'learning') {
    return spineEventOf({
      id: `${runId}:${output.id}`,
      atMs: Date.parse(output.at),
      parts: [{ kind: 'text', text: `Explained: ${output.item.title}` }],
      open: { kind: 'entry', entry: output },
      openLabel: 'Open in Context',
      result: 'learning',
    });
  }
  const kind = output.kind === 'plan' ? 'plan' : output.artifact.kind;
  const title = output.kind === 'plan' ? output.plan.title : output.artifact.title;
  return spineEventOf({
    id: `${runId}:${output.id}`,
    atMs: Date.parse(output.at),
    parts: [{ kind: 'text', text: `${ARTIFACT_KIND_MARKER_LABEL[kind]} created: ${title}` }],
    open: { kind: 'entry', entry: output },
    openLabel: `Open ${ARTIFACT_KIND_MARKER_LABEL[kind].toLowerCase()}`,
    result: kind,
  });
};
