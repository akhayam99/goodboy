import {
  createSessionImportReader,
  SESSION_IMPORT_LIMITS,
  type SessionImportOutcome,
} from '@goodboy/core/session-import';

type ProgressParams = {
  readonly percent: number;
};

type Params = {
  readonly file: Pick<Blob, 'size' | 'slice'>;
  readonly isCurrent: () => boolean;
  readonly onProgress: (params: ProgressParams) => void;
};

type TextParams = {
  readonly text: string;
};

export type SessionFileOutcome =
  | SessionImportOutcome
  | { readonly status: 'refused'; readonly reason: 'too-large' }
  | { readonly status: 'cancelled' };

export const readSessionFile = async ({
  file,
  isCurrent,
  onProgress,
}: Params): Promise<SessionFileOutcome> => {
  const { fileBytes, blockBytes, lineChars } = SESSION_IMPORT_LIMITS;
  if (file.size > fileBytes) {
    return { status: 'refused', reason: 'too-large' };
  }
  const reader = createSessionImportReader();
  const decoder = new TextDecoder();
  let held = '';
  let isInsideLongLine = false;

  const endLine = (): 'more' | 'stop' => {
    const line = held;
    held = '';
    if (isInsideLongLine) {
      isInsideLongLine = false;
      reader.skipLine();
      return 'more';
    }
    return reader.pushLine({ line });
  };

  const hold = ({ text }: TextParams) => {
    if (isInsideLongLine) {
      return;
    }
    if (held.length + text.length > lineChars) {
      isInsideLongLine = true;
      held = '';
      return;
    }
    held += text;
  };

  const takeText = ({ text }: TextParams): 'more' | 'stop' => {
    let start = 0;
    let end = text.indexOf('\n');
    while (end !== -1) {
      hold({ text: text.slice(start, end) });
      if (endLine() === 'stop') {
        return 'stop';
      }
      start = end + 1;
      end = text.indexOf('\n', start);
    }
    hold({ text: text.slice(start) });
    return 'more';
  };

  for (let offset = 0; offset < file.size; offset += blockBytes) {
    const bytes = await file.slice(offset, offset + blockBytes).arrayBuffer();
    if (!isCurrent()) {
      return { status: 'cancelled' };
    }
    if (takeText({ text: decoder.decode(bytes, { stream: true }) }) === 'stop') {
      return reader.finish();
    }
    const done = (offset + bytes.byteLength) / file.size;
    onProgress({ percent: Math.min(100, Math.round(done * 100)) });
  }
  hold({ text: decoder.decode() });
  endLine();
  return reader.finish();
};
