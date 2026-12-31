import { clip } from '../../../../shared/utils/clip';
import { formatInteger } from '../../../../shared/utils/formatInteger';
import type { WriterWaitView } from './useWriterWait';

type WriterWaitCopy = Readonly<{
  title: string;
  body: string | null;
}>;

type Params = Readonly<{ view: WriterWaitView }>;

const OTHER_AGENT = 'Another agent is writing in this folder.';

const TITLE_MAX = 60;

const whenLine = ({ minutes }: Pick<WriterWaitView, 'minutes'>): string => {
  if (minutes === null) {
    return 'This reply starts by itself when it finishes.';
  }
  const unit = minutes === 1 ? 'minute' : 'minutes';
  return `This reply starts by itself when it finishes, in about ${minutes} ${unit}.`;
};

const writerName = ({ writer }: Pick<WriterWaitView, 'writer'>): string => {
  if (writer.kind === 'session') {
    return `"${clip({ text: writer.sessionTitle, limit: TITLE_MAX })}"`;
  }
  if (writer.kind === 'this-session') {
    return 'Another agent in this session';
  }
  return 'Another session';
};

export const writerWaitCopy = ({ view }: Params): WriterWaitCopy => {
  if (view.firstCopy !== undefined) {
    const { firstCopy } = view;
    return {
      title: `Saving ${view.folderName ?? 'the folder'} before the first reply.`,
      body:
        firstCopy === null
          ? null
          : `${formatInteger(firstCopy.savedCount)} of ${formatInteger(firstCopy.totalCount)} files.`,
    };
  }
  const when = whenLine({ minutes: view.minutes });
  if (view.partName !== undefined) {
    return {
      title: `Waiting for ${view.partName}.`,
      body: `It is still running and works on files this part also changes. ${when}`,
    };
  }
  if (view.folderName === null) {
    return { title: 'Waiting for the writer.', body: `${OTHER_AGENT} ${when}` };
  }
  return {
    title: `Waiting to write in ${view.folderName}.`,
    body: `${writerName({ writer: view.writer })} is writing there now. ${when}`,
  };
};
