// @vitest-environment node
import { SESSION_IMPORT_LIMITS } from '@goodboy/core/session-import';
import { describe, expect, it, vi } from 'vitest';
import { readSessionFile } from './readSessionFile';

const META =
  '{"timestamp":"2026-06-02T10:00:00.000Z","type":"session_meta","payload":{"id":"mock-1","cwd":"/work/ledger-core","originator":"codex_cli","cli_version":"0.118.0","git":{"branch":"main"}}}';
const ASK =
  '{"timestamp":"2026-06-02T10:00:02.000Z","type":"event_msg","payload":{"type":"user_message","message":"Add an idempotency key 🐕"}}';
const REPLY =
  '{"timestamp":"2026-06-02T10:00:09.000Z","type":"response_item","payload":{"type":"message","role":"assistant","content":[{"type":"output_text","text":"Added the key to notify-relay."}]}}';

type ReadParams = {
  readonly file: Pick<Blob, 'size' | 'slice'>;
  readonly isCurrent?: () => boolean;
  readonly onProgress?: () => void;
};

const read = ({ file, isCurrent = () => true, onProgress = () => undefined }: ReadParams) =>
  readSessionFile({ file, isCurrent, onProgress });

const textsOf = async ({ file }: ReadParams) => {
  const outcome = await read({ file });
  return outcome.status === 'ready'
    ? outcome.conversation.messages.map((message) => message.text)
    : outcome;
};

const PART_BYTES = 13;
const TEXTS = ['Add an idempotency key 🐕', 'Added the key to notify-relay.'];

describe('readSessionFile', () => {
  it('reads a file with a byte order mark, windows line ends and no last newline', async () => {
    const file = new Blob([`\ufeff${[META, ASK, REPLY].join('\r\n')}`]);

    expect(await textsOf({ file })).toEqual(TEXTS);
  });

  it('joins a line and a character cut between two blocks', async () => {
    const bytes = new TextEncoder().encode([META, ASK, REPLY].join('\n'));
    const bytewise: Pick<Blob, 'size' | 'slice'> = {
      size: SESSION_IMPORT_LIMITS.fileBytes,
      slice: (start = 0) => {
        const index = (start / SESSION_IMPORT_LIMITS.blockBytes) * PART_BYTES;
        return new Blob([bytes.slice(index, index + PART_BYTES)]);
      },
    };

    expect(await textsOf({ file: bytewise })).toEqual(TEXTS);
  });

  it('skips a line too long to hold and counts it', async () => {
    const long = `{"image":"${'a'.repeat(SESSION_IMPORT_LIMITS.lineChars)}"}`;
    const outcome = await read({ file: new Blob([[META, ASK, long, REPLY].join('\n')]) });

    expect(outcome).toMatchObject({ status: 'ready', conversation: { unreadableLines: 1 } });
  });

  it('refuses a file over the limit without reading it', async () => {
    const slice = vi.fn();
    const file = { size: SESSION_IMPORT_LIMITS.fileBytes + 1, slice };

    expect(await read({ file })).toEqual({ status: 'refused', reason: 'too-large' });
    expect(slice).not.toHaveBeenCalled();
  });

  it('stops when a newer request took its place', async () => {
    const onProgress = vi.fn();
    const file = new Blob([[META, ASK].join('\n')]);

    expect(await read({ file, isCurrent: () => false, onProgress })).toEqual({
      status: 'cancelled',
    });
    expect(onProgress).not.toHaveBeenCalled();
  });

  it('reports the progress up to the end', async () => {
    const onProgress = vi.fn();
    await read({ file: new Blob([[META, ASK].join('\n')]), onProgress });

    expect(onProgress).toHaveBeenLastCalledWith({ percent: 100 });
  });
});
