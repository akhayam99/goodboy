import type { MessageAttachment } from '@goodboy/types';
import type { AutoDelegationRole } from './roles';

export const ATTACHMENT_STATES = ['open', 'planned', 'resolved'] as const;

export type AttachmentState = (typeof ATTACHMENT_STATES)[number];

export const ATTACHMENT_RESOLVER_ROLES = [
  'implementer',
  'ci-fixer',
  'docs',
  'scribe',
] as const satisfies ReadonlyArray<AutoDelegationRole>;

export const AUTO_ATTACH_MAX = 6;

export type AttachmentReport = Readonly<{
  addressed: ReadonlyArray<string>;
  notRelevant: ReadonlyArray<string>;
}>;

export const EMPTY_ATTACHMENT_REPORT: AttachmentReport = { addressed: [], notRelevant: [] };

type KeyParams = {
  readonly value: string;
};

const attachmentKeyOf = ({ value }: KeyParams): string => value.trim().toLowerCase();

type NameParams = {
  readonly attachment: Pick<MessageAttachment, 'id' | 'fileName' | 'relPath'>;
  readonly name: string;
};

export const isAttachmentNamed = ({ attachment, name }: NameParams): boolean => {
  const wanted = attachmentKeyOf({ value: name });
  if (wanted === '') {
    return false;
  }
  const relPath = attachmentKeyOf({ value: attachment.relPath });
  return (
    attachmentKeyOf({ value: attachment.id }) === wanted ||
    attachmentKeyOf({ value: attachment.fileName }) === wanted ||
    relPath === wanted ||
    relPath.endsWith(`/${wanted}`)
  );
};

type NamedParams = {
  readonly candidates: ReadonlyArray<MessageAttachment>;
  readonly names: ReadonlyArray<string>;
};

export const attachmentsNamedBy = ({
  candidates,
  names,
}: NamedParams): ReadonlyArray<MessageAttachment> =>
  candidates.filter((attachment) => names.some((name) => isAttachmentNamed({ attachment, name })));

type CitedParams = {
  readonly candidates: ReadonlyArray<MessageAttachment>;
  readonly text: string;
};

type CitedAsParams = {
  readonly haystack: string;
  readonly token: string;
};

type NameCharParams = {
  readonly char: string | undefined;
};

const isCitationNameChar = ({ char }: NameCharParams): boolean =>
  char !== undefined && /[a-z0-9_.-]/.test(char);

const isCitedAs = ({ haystack, token }: CitedAsParams): boolean => {
  let from = haystack.indexOf(token);
  while (from !== -1) {
    const before = from === 0 ? undefined : haystack[from - 1];
    const end = from + token.length;
    const after = haystack[end] === '.' ? haystack[end + 1] : haystack[end];
    if (!isCitationNameChar({ char: before }) && !isCitationNameChar({ char: after })) {
      return true;
    }
    from = haystack.indexOf(token, from + 1);
  }
  return false;
};

export const attachmentsCitedIn = ({
  candidates,
  text,
}: CitedParams): ReadonlyArray<MessageAttachment> => {
  const haystack = text.toLowerCase();
  return candidates.filter(
    (attachment) =>
      isCitedAs({ haystack, token: attachment.id.toLowerCase() }) ||
      (attachment.fileName !== '' &&
        isCitedAs({ haystack, token: attachment.fileName.toLowerCase() })),
  );
};

type StateParams = {
  readonly attachment: MessageAttachment;
  readonly resolvedIds: ReadonlySet<string>;
  readonly plannedIds: ReadonlySet<string>;
};

export const attachmentStateOf = ({
  attachment,
  resolvedIds,
  plannedIds,
}: StateParams): AttachmentState => {
  if (resolvedIds.has(attachment.id)) {
    return 'resolved';
  }
  return plannedIds.has(attachment.id) ? 'planned' : 'open';
};

type SelectParams = {
  readonly candidates: ReadonlyArray<MessageAttachment>;
  readonly resolvedIds: ReadonlySet<string>;
  readonly plannedIds: ReadonlySet<string>;
  readonly names: ReadonlyArray<string> | null;
  readonly stepText: string | null;
};

export type AttachmentSelection = Readonly<{
  attached: ReadonlyArray<MessageAttachment>;
  heldBack: ReadonlyArray<MessageAttachment>;
}>;

export const attachmentsForChildOf = ({
  candidates,
  resolvedIds,
  plannedIds,
  names,
  stepText,
}: SelectParams): AttachmentSelection => {
  if (names !== null) {
    return { attached: attachmentsNamedBy({ candidates, names }), heldBack: [] };
  }
  const states = candidates.map((attachment) => ({
    attachment,
    state: attachmentStateOf({ attachment, resolvedIds, plannedIds }),
  }));
  const open = states.filter((entry) => entry.state === 'open').map((entry) => entry.attachment);
  const planned =
    stepText === null
      ? []
      : attachmentsCitedIn({
          candidates: states
            .filter((entry) => entry.state === 'planned')
            .map((entry) => entry.attachment),
          text: stepText,
        });
  const heldBack = open.slice(0, Math.max(0, open.length - AUTO_ATTACH_MAX));
  const kept = new Set([...open.slice(heldBack.length), ...planned].map((entry) => entry.id));
  return {
    attached: candidates.filter((attachment) => kept.has(attachment.id)),
    heldBack,
  };
};

type ResolveParams = {
  readonly role: AutoDelegationRole;
  readonly isSuccess: boolean;
  readonly given: ReadonlyArray<MessageAttachment>;
  readonly report: AttachmentReport;
};

export const attachmentsResolvedBy = ({
  role,
  isSuccess,
  given,
  report,
}: ResolveParams): ReadonlyArray<MessageAttachment> => {
  if (!isSuccess || !ATTACHMENT_RESOLVER_ROLES.some((candidate) => candidate === role)) {
    return [];
  }
  const skipped = new Set(
    attachmentsNamedBy({ candidates: given, names: report.notRelevant }).map(
      (attachment) => attachment.id,
    ),
  );
  return attachmentsNamedBy({ candidates: given, names: report.addressed }).filter(
    (attachment) => !skipped.has(attachment.id),
  );
};

type OutlineParams = {
  readonly candidates: ReadonlyArray<MessageAttachment>;
  readonly resolvedIds: ReadonlySet<string>;
  readonly plannedIds: ReadonlySet<string>;
};

export const ATTACHMENTS_HEADER = 'ATTACHMENTS STILL IN PLAY';

export const attachmentsOutlineOf = ({
  candidates,
  resolvedIds,
  plannedIds,
}: OutlineParams): string | null => {
  const lines = candidates.flatMap((attachment): ReadonlyArray<string> => {
    const state = attachmentStateOf({ attachment, resolvedIds, plannedIds });
    return state === 'resolved' ? [] : [`  ${attachment.id}: ${attachment.fileName} (${state})`];
  });
  if (lines.length === 0) {
    return null;
  }
  return [
    ATTACHMENTS_HEADER,
    'An open one goes to a new agent on its own. Pass `"attachments":["<id>"]` on a child to give exactly those, a resolved one included. You never get the image bytes again.',
    ...lines,
  ].join('\n');
};
