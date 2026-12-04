import { describe, expect, it } from 'vitest';
import { parseAutoBlock } from './autoBlock';

const PART = { file: 'README.md', old: 'recieve', new: 'receive' };

const block = (json: unknown): string => `<<auto>>${JSON.stringify(json)}<</auto>>`;

const edit = (fields: Readonly<Record<string, unknown>>): string =>
  block({
    action: 'edit',
    mount: 'notify-relay',
    message: 'docs: fix receive',
    edits: [PART],
    ...fields,
  });

describe('the edit block', () => {
  it('reads the mount, the commit subject and each exact replacement', () => {
    const outcome = parseAutoBlock({ text: edit({}) });

    expect(outcome).toEqual({
      kind: 'block',
      block: {
        action: 'edit',
        mount: 'notify-relay',
        message: 'docs: fix receive',
        edits: [{ file: 'README.md', oldText: 'recieve', newText: 'receive' }],
      },
    });
  });

  it('leaves the mount empty when none is named', () => {
    const outcome = parseAutoBlock({ text: edit({ mount: undefined }) });

    expect(outcome.kind === 'block' && outcome.block.action === 'edit' && outcome.block.mount).toBe(
      null,
    );
  });

  it('keeps the spaces and the line breaks of the old and the new text whole', () => {
    const outcome = parseAutoBlock({
      text: edit({ edits: [{ file: 'a.md', old: '  one\n', new: '' }] }),
    });

    expect(
      outcome.kind === 'block' && outcome.block.action === 'edit' && outcome.block.edits,
    ).toEqual([{ file: 'a.md', oldText: '  one\n', newText: '' }]);
  });

  it.each([
    ['no commit subject', { message: undefined }],
    ['a two line subject', { message: 'one\ntwo' }],
    ['no edits', { edits: [] }],
    ['edits that are not a list', { edits: PART }],
    ['more than 20 edits', { edits: Array.from({ length: 21 }, () => PART) }],
    ['an edit with no file', { edits: [{ old: 'a', new: 'b' }] }],
    ['an edit with an empty old text', { edits: [{ file: 'a.md', old: '', new: 'b' }] }],
    ['an edit with no new text', { edits: [{ file: 'a.md', old: 'a' }] }],
    [
      'an old text past 20,000 characters',
      { edits: [{ file: 'a.md', old: 'x'.repeat(20_001), new: 'b' }] },
    ],
  ])('refuses %s', (_name, fields) => {
    expect(parseAutoBlock({ text: edit(fields) }).kind).toBe('invalid');
  });
});
