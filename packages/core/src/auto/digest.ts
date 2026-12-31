import {
  AUTO_DELIVERY_ARTIFACT_CHARS,
  AUTO_DELIVERY_ARTIFACTS_TOTAL_CHARS,
  AUTO_DIGEST_SETTLED_MAX,
  AUTO_DIGEST_TASK_CHARS,
} from './limits';
import { oneLine } from './oneLine';
import type { AutoSubstepRole } from './substep';

export type DigestQuestion = Readonly<{
  questionId: string;
  isOnPage?: boolean;
  text: string;
  needs?: AutoSubstepRole;
}>;

export type DigestDelegation = Readonly<{
  id: string;
  role: string;
  state: string;
  outcome: string | null;
  task: string;
  createdAt: number;
  question: DigestQuestion | null;
  parentId?: string;
  folderHolderId?: string;
  isEnded?: boolean;
  askCall?: string;
}>;

type SubstepNeedsParams = {
  readonly needs: AutoSubstepRole;
};

export const substepNeedsLine = ({ needs }: SubstepNeedsParams): string =>
  `It asks for a ${needs}. Start one with "forQuestion" set to the question id, or answer it yourself. A substep costs one delegation and two attempts of this conversation's counters.`;

export type StateDigestParams = Readonly<{
  delegations: ReadonlyArray<DigestDelegation>;
  nowMs: number;
  isOpenOnly?: boolean;
}>;

type AgeParams = {
  readonly ms: number;
};

const ageLabel = ({ ms }: AgeParams): string => {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  if (minutes < 1) {
    return 'under a minute';
  }
  if (minutes < 120) {
    return `${minutes} min`;
  }
  return `${Math.floor(minutes / 60)} h`;
};

type OpenLineParams = {
  readonly delegation: DigestDelegation;
  readonly nowMs: number;
};

const openLine = ({ delegation, nowMs }: OpenLineParams): string => {
  const task = oneLine({ text: delegation.task, max: AUTO_DIGEST_TASK_CHARS });
  if (delegation.askCall !== undefined) {
    return `- ${delegation.id} ${delegation.role}, waiting for the user to allow or refuse \`${oneLine({ text: delegation.askCall, max: AUTO_DIGEST_TASK_CHARS })}\`. It goes on by itself after the answer, so do not give its work to another agent: ${task}`;
  }
  if (delegation.state === 'paused' && delegation.question?.isOnPage === true) {
    return `- ${delegation.id} ${delegation.role}, waiting for the person to answer on their screen, then it goes on by itself: ${oneLine({ text: delegation.question.text, max: AUTO_DIGEST_TASK_CHARS })}. Do not start its work again and do not ask the person to do it by hand.`;
  }
  if (delegation.state === 'paused' && delegation.question !== null) {
    const needs =
      delegation.question.needs === undefined
        ? ''
        : ` ${substepNeedsLine({ needs: delegation.question.needs })}`;
    return `- ${delegation.id} ${delegation.role}, waiting for your answer (question ${delegation.question.questionId}): ${oneLine({ text: delegation.question.text, max: AUTO_DIGEST_TASK_CHARS })}${needs}`;
  }
  const age = ageLabel({ ms: nowMs - delegation.createdAt });
  const substep = delegation.parentId === undefined ? '' : ` (helps ${delegation.parentId})`;
  if (delegation.folderHolderId !== undefined) {
    return `- ${delegation.id} ${delegation.role}${substep}, not started: ${delegation.folderHolderId} writes in the same folder now, it starts after: ${task}`;
  }
  if (delegation.isEnded === true) {
    return `- ${delegation.id} ${delegation.role}${substep}, finished, its result comes with the rest of the step: ${task}`;
  }
  return `- ${delegation.id} ${delegation.role}${substep}, ${delegation.state.replace('_', ' ')} for ${age}: ${task}`;
};

type GroupParams = {
  readonly delegations: ReadonlyArray<DigestDelegation>;
};

type OutcomeParams = {
  readonly outcome: string | null;
};

const outcomeWordOf = ({ outcome }: OutcomeParams): string => {
  if (outcome === null) {
    return 'settled';
  }
  return outcome === 'completed' ? 'ok' : outcome.replace(/_/g, ' ');
};

type PluralParams = {
  readonly role: string;
  readonly count: number;
};

const pluralOf = ({ role, count }: PluralParams): string => {
  const spaced = role.replace(/[-_]/g, ' ');
  const name = `${spaced.charAt(0).toUpperCase()}${spaced.slice(1)}`;
  return count === 1 || name.endsWith('s') ? name : `${name}s`;
};

const groupedLineOf = ({ delegations }: GroupParams): string => {
  const roles = [...new Set(delegations.map((delegation) => delegation.role))];
  const groups = roles.map((role) => {
    const ofRole = delegations.filter((delegation) => delegation.role === role);
    const outcomes = [
      ...new Set(ofRole.map((delegation) => outcomeWordOf({ outcome: delegation.outcome }))),
    ];
    const counts = outcomes.map(
      (word) =>
        `${ofRole.filter((delegation) => outcomeWordOf({ outcome: delegation.outcome }) === word).length} ${word}`,
    );
    return `${ofRole.length} ${pluralOf({ role, count: ofRole.length })}, ${counts.join(', ')}`;
  });
  return `Earlier agents, grouped: ${groups.join('; ')}.`;
};

export const buildStateDigest = ({
  delegations,
  nowMs,
  isOpenOnly = false,
}: StateDigestParams): string => {
  if (delegations.length === 0) {
    return 'STATE OF THIS CONVERSATION\nNo agent has been started yet.';
  }
  const open = delegations.filter(
    (delegation) => delegation.state !== 'settled' || delegation.askCall !== undefined,
  );
  const settled = isOpenOnly ? [] : delegations.filter((delegation) => !open.includes(delegation));
  const shown = settled.slice(-AUTO_DIGEST_SETTLED_MAX);
  const grouped = settled.slice(0, settled.length - shown.length);
  const lines = ['STATE OF THIS CONVERSATION'];
  lines.push(
    open.length === 0
      ? 'No agent is open.'
      : `Open agents:\n${open.map((delegation) => openLine({ delegation, nowMs })).join('\n')}`,
  );
  if (grouped.length > 0) {
    lines.push(groupedLineOf({ delegations: grouped }));
  }
  if (shown.length > 0) {
    const list = shown
      .map((delegation) => `${delegation.id} ${delegation.role} ${delegation.outcome ?? 'settled'}`)
      .join('; ');
    lines.push(`Settled agents: ${list}.`);
  }
  return lines.join('\n');
};

export type DeliveryArtifactBody = Readonly<{
  id: string;
  kind: string;
  title: string;
  revision: number;
  body: string;
}>;

export type ArtifactBodiesParams = Readonly<{
  artifacts: ReadonlyArray<DeliveryArtifactBody>;
}>;

export const buildArtifactBodiesBlock = ({ artifacts }: ArtifactBodiesParams): string => {
  if (artifacts.length === 0) {
    return '';
  }
  let used = 0;
  const blocks: string[] = [];
  for (const artifact of artifacts) {
    const room = Math.min(AUTO_DELIVERY_ARTIFACT_CHARS, AUTO_DELIVERY_ARTIFACTS_TOTAL_CHARS - used);
    const header = `ARTIFACT ${artifact.id} (${artifact.kind}) "${oneLine({ text: artifact.title, max: 160 })}" v${artifact.revision}`;
    if (room <= 0) {
      blocks.push(`${header}\n[text not shown: the room for artifacts in this message is used]`);
      continue;
    }
    const isCut = artifact.body.length > room;
    const text = isCut ? artifact.body.slice(0, room) : artifact.body;
    used += text.length;
    blocks.push(
      isCut
        ? `${header}\n${text}\n[cut: ${artifact.body.length - room} more characters]`
        : `${header}\n${text}`,
    );
  }
  return blocks.join('\n\n');
};
