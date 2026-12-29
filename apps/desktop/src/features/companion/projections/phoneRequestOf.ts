import type { OnceLimits } from '@goodboy/core/permissions';
import { askReader } from '../../../shared/platform/askReader';
import { isWindowsPath } from '../../../shared/utils/nativePath/isWindowsPath';
import { changeCountsOf } from '../../permissions/commandText/changeCountsOf';
import { hasUnknownCommandField } from '../../permissions/commandText/hasUnknownCommandField';
import { hasUnseenCharacters } from '../../permissions/commandText/hasUnseenCharacters';
import { isOutsideSandbox } from '../../permissions/commandText/isOutsideSandbox';
import { folderLabelled, folderLabelOf, type RunFolder } from './folderLabelled';
import { safeTextOf } from './safeTextOf';

const MAX = 400;

type Params = {
  readonly toolName: string;
  readonly input: unknown;
  readonly folder: RunFolder | null;
};

type RequestParams = Params & {
  readonly limits: OnceLimits;
};

type Sent = Readonly<{
  text: string;
  hasLabel: boolean;
  isExact: boolean;
}>;

type FieldParams = {
  readonly input: unknown;
  readonly key: string;
};

type PathParams = Pick<Params, 'folder'> & {
  readonly path: string;
};

export type PhoneRequest = Readonly<{
  text: string;
  isWhole: boolean;
}>;

const UNDO_RULE = 'You can allow it here only if you can undo it in Changes.';

const READ_FIELDS: ReadonlySet<string> = new Set(['file_path', 'offset', 'limit', 'pages']);

const sentFieldOf = ({ input, key }: FieldParams): string | null => {
  const value: unknown =
    typeof input === 'object' && input !== null ? Reflect.get(input, key) : undefined;
  return typeof value === 'string' && value !== '' ? value : null;
};

const sentPathOf = ({ path, folder }: PathParams): Sent => {
  if (folder === null || isWindowsPath({ path }) || isWindowsPath({ path: folder.path })) {
    return { text: path, hasLabel: false, isExact: false };
  }
  const label = folderLabelOf({ name: folder.name });
  const hasStepUp = path.split('/').includes('..');
  if (!path.startsWith('/') && !path.startsWith('~')) {
    return { text: `${label}/${path}`, hasLabel: true, isExact: !hasStepUp };
  }
  const isInside = path === folder.path || path.startsWith(`${folder.path}/`);
  return isInside
    ? {
        text: `${label}${path.slice(folder.path.length)}`,
        hasLabel: true,
        isExact: !hasStepUp,
      }
    : { text: path, hasLabel: false, isExact: false };
};

type WordsParams = Pick<Params, 'folder'> & {
  readonly text: string;
};

const sentWordsOf = ({ text, folder }: WordsParams): Sent =>
  folder === null ? { text, hasLabel: false, isExact: true } : folderLabelled({ text, folder });

const sentOf = ({ toolName, input, folder }: Params): Sent => {
  const command = askReader().askedCommandOf({ toolName, input }) ?? '';
  if (command !== '') {
    const sent = sentWordsOf({ text: command, folder });
    const isAllSaid = !hasUnknownCommandField({ input }) && !isOutsideSandbox({ toolName, input });
    return { ...sent, isExact: sent.isExact && isAllSaid };
  }
  const toolClass = askReader().toolClassOf({ toolName });
  const file =
    sentFieldOf({ input, key: 'file_path' }) ?? sentFieldOf({ input, key: 'notebook_path' });
  if (file !== null && (toolClass === 'edit' || toolName === 'Read')) {
    const sent = sentPathOf({ path: file, folder });
    const named = `${toolName} ${sent.text}`;
    if (toolClass === 'edit') {
      const counts = changeCountsOf({ toolName, input });
      return counts === null
        ? { ...sent, text: named, isExact: false }
        : {
            ...sent,
            text: `${named}, ${counts.added} ${counts.added === 1 ? 'line' : 'lines'} added, ${counts.removed} removed. ${UNDO_RULE}`,
          };
    }
    const isAllSaid = Object.keys(Object(input)).every((key) => READ_FIELDS.has(key));
    return { ...sent, text: named, isExact: sent.isExact && isAllSaid };
  }
  if (toolClass === 'read' && typeof input === 'object' && input !== null) {
    const { path: _path, ...rest }: Record<string, unknown> = { ...input };
    const sent = sentPathOf({
      path: sentFieldOf({ input, key: 'path' }) ?? folder?.path ?? '',
      folder,
    });
    return { ...sent, text: `${toolName} ${JSON.stringify(rest)} in ${sent.text}` };
  }
  return sentWordsOf({ text: input == null ? '' : (JSON.stringify(input) ?? ''), folder });
};

export const phoneRequestOf = ({
  toolName,
  input,
  folder,
  limits,
}: RequestParams): PhoneRequest => {
  const sent = sentOf({ toolName, input, folder });
  const { isForTurn, allowLabel } = askReader().onceWordsOf({ toolName, input, limits });
  const notes = [
    ...(sent.hasLabel && folder !== null
      ? [`${folderLabelOf({ name: folder.name })} is the folder it runs in.`]
      : []),
    ...(isForTurn ? [`Your yes means: ${allowLabel}.`] : []),
  ];
  const foot = notes.length === 0 ? '' : `\n\n${notes.join('\n')}`;
  const text = safeTextOf({
    text: sent.text,
    max: Math.max(1, MAX - foot.length),
    isSystemKept: true,
  });
  return {
    text: `${text}${foot}`,
    isWhole:
      sent.isExact &&
      text === sent.text &&
      foot.length < MAX &&
      !hasUnseenCharacters({ text: `${sent.text}${foot}` }),
  };
};
