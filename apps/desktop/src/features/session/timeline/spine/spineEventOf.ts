import type { TimelineQuestionEntry } from '../buildTimelineGroups';
import type {
  SpineEvent,
  SpineFold,
  SpineOpen,
  SpinePart,
  SpineResult,
  SpineTone,
} from '../sessionSpineTypes';
import { spineTextOf } from './spineTextOf';

type Params = {
  readonly id: string;
  readonly atMs: number;
  readonly tone?: SpineTone;
  readonly parts: ReadonlyArray<SpinePart>;
  readonly extraAgentIds?: ReadonlyArray<string>;
  readonly mountIds?: ReadonlyArray<string>;
  readonly requestIndex?: number | null;
  readonly open?: SpineOpen | null;
  readonly openLabel?: string | null;
  readonly answer?: TimelineQuestionEntry | null;
  readonly isAsk?: boolean;
  readonly result?: SpineResult | null;
  readonly fold?: SpineFold | null;
  readonly details?: ReadonlyArray<string>;
};

const NONE: ReadonlyArray<string> = [];

type AgentIdsOfParams = {
  readonly parts: ReadonlyArray<SpinePart>;
  readonly extra: ReadonlyArray<string>;
};

const agentIdsOf = ({ parts, extra }: AgentIdsOfParams): ReadonlyArray<string> => {
  const ids = new Set<string>(extra);
  for (const part of parts) {
    if (part.kind === 'agent' && part.agentId !== null) {
      ids.add(part.agentId);
    }
  }
  return [...ids];
};

type SubjectIdOfParams = {
  readonly parts: ReadonlyArray<SpinePart>;
};

const subjectIdOf = ({ parts }: SubjectIdOfParams): string | null => {
  for (const part of parts) {
    if (part.kind === 'agent' && part.isSubject) {
      return part.agentId;
    }
  }
  return null;
};

export const spineEventOf = ({
  id,
  atMs,
  tone = 'neutral',
  parts,
  extraAgentIds = NONE,
  mountIds = NONE,
  requestIndex = null,
  open = null,
  openLabel = null,
  answer = null,
  isAsk = false,
  result = null,
  fold = null,
  details = NONE,
}: Params): SpineEvent => ({
  id,
  atMs,
  tone,
  parts,
  text: spineTextOf({ parts }),
  subjectAgentId: subjectIdOf({ parts }),
  agentIds: agentIdsOf({ parts, extra: extraAgentIds }),
  mountIds,
  requestIndex,
  open,
  openLabel,
  answer,
  isAsk,
  result,
  fold,
  details,
});
