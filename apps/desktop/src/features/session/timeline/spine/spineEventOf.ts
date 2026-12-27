import type { SpineEvent, SpineOpen, SpinePart, SpineResult } from '../sessionSpineTypes';
import { spineTextOf } from './spineTextOf';

type Params = {
  readonly id: string;
  readonly atMs: number;
  readonly parts: ReadonlyArray<SpinePart>;
  readonly extraAgentIds?: ReadonlyArray<string>;
  readonly mountIds?: ReadonlyArray<string>;
  readonly open?: SpineOpen | null;
  readonly openLabel?: string | null;
  readonly result?: SpineResult | null;
  readonly details?: ReadonlyArray<string>;
  readonly ownerAgentId?: string | null;
  readonly ownerAtMs?: number;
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
  parts,
  extraAgentIds = NONE,
  mountIds = NONE,
  open = null,
  openLabel = null,
  result = null,
  details = NONE,
  ownerAgentId = subjectIdOf({ parts }),
  ownerAtMs = atMs,
}: Params): SpineEvent => ({
  id,
  atMs,
  parts,
  text: spineTextOf({ parts }),
  subjectAgentId: subjectIdOf({ parts }),
  ownerAgentId,
  ownerAtMs,
  agentIds: agentIdsOf({ parts, extra: extraAgentIds }),
  mountIds,
  open,
  openLabel,
  result,
  details,
});
