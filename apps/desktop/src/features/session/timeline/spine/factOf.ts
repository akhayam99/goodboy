import { ARTIFACT_KIND_MARKER_LABEL } from '../../../artifacts/artifactPresentation';
import type { TimelineAgentEntry, TimelineTopLevelEntry } from '../buildTimelineGroups';
import { activityMountIdsOf } from '../activityMountIdsOf';
import { sessionEventSecondary, type TimelineLabelSegment } from '../sessionEventPresentation';
import type { SpineFact, SpinePart } from '../sessionSpineTypes';
import { timelineEntrySegmentsOf } from '../timelineEntrySegmentsOf';
import type { SpineContext } from './spineContext';
import { spineTextOf } from './spineTextOf';

export type FactEntry = Exclude<TimelineTopLevelEntry, TimelineAgentEntry>;

type Params = {
  readonly entry: FactEntry;
  readonly context: SpineContext;
};

type PartsParams = {
  readonly entry: FactEntry;
};

type PartsOfSegmentsParams = {
  readonly segments: ReadonlyArray<TimelineLabelSegment>;
};

const partsOfSegments = ({ segments }: PartsOfSegmentsParams): ReadonlyArray<SpinePart> =>
  segments.map((segment): SpinePart =>
    segment.kind === 'value'
      ? { kind: 'value', text: segment.text }
      : { kind: 'text', text: segment.text },
  );

const factPartsOf = ({ entry }: PartsParams): ReadonlyArray<SpinePart> => {
  if (entry.kind === 'plan') {
    return [
      { kind: 'text', text: `${ARTIFACT_KIND_MARKER_LABEL.plan} created: ${entry.plan.title}` },
    ];
  }
  if (entry.kind === 'artifact') {
    return [
      {
        kind: 'text',
        text: `${ARTIFACT_KIND_MARKER_LABEL[entry.artifact.kind]} created: ${entry.artifact.title}`,
      },
    ];
  }
  if (entry.kind === 'learning') {
    const { topic, title } = entry.item;
    return [{ kind: 'text', text: `Explained: ${topic === null ? title : `${topic} · ${title}`}` }];
  }
  if (entry.kind === 'question') {
    const first = entry.questions[0]?.text;
    if (
      first !== undefined &&
      entry.questions.every((question) => question.status === 'answered')
    ) {
      return [{ kind: 'text', text: `You answered: ${first}` }];
    }
    if (
      first !== undefined &&
      entry.questions.every((question) => question.status === 'dismissed')
    ) {
      return [{ kind: 'text', text: `You dismissed: ${first}` }];
    }
  }
  const parts = partsOfSegments({ segments: timelineEntrySegmentsOf({ entry }) });
  if (entry.kind !== 'event') {
    return parts;
  }
  const secondary = sessionEventSecondary({ event: entry.event });
  return secondary === null ? parts : [...parts, { kind: 'text', text: ` · ${secondary}` }];
};

export const factOf = ({ entry, context }: Params): SpineFact => {
  const parts = factPartsOf({ entry });
  return {
    kind: 'fact',
    id: entry.id,
    atMs: Date.parse(entry.at),
    parts,
    text: spineTextOf({ parts }),
    entry,
    mountIds: [...activityMountIdsOf({ entry, mounts: context.mounts })],
    details: [],
    isUnread: false,
  };
};
