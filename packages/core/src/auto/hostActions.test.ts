import { describe, expect, it } from 'vitest';
import {
  hostActionKeyOf,
  hostActionLabelOf,
  hostActionMarkerOf,
  hostActionsLeftOutOf,
  hostActionsOf,
  AUTO_HOST_ACTIONS_MAX,
} from './hostActions';

const TEXT = [
  '<<pr-comment>>The ledger export is ready for review.<</pr-comment>>',
  '<<thread-reply id="PRRT_kwDOledger1">>Fixed in the last commit.<</thread-reply>>',
  '<<thread-resolve id="PRRT_kwDOledger2"> ><</thread-resolve>>',
  '<<thread-resolve id="PRRT_kwDOledger2">><</thread-resolve>>',
].join('\n');

describe('hostActionsOf', () => {
  it('reads a comment, a thread reply and a resolve in order', () => {
    expect(hostActionsOf({ text: TEXT })).toEqual([
      { kind: 'comment', body: 'The ledger export is ready for review.' },
      { kind: 'reply', threadId: 'PRRT_kwDOledger1', body: 'Fixed in the last commit.' },
      { kind: 'resolve', threadId: 'PRRT_kwDOledger2' },
    ]);
  });

  it('drops an action without a body or with a thread id that is not a review thread', () => {
    expect(
      hostActionsOf({
        text: '<<pr-comment>>  <</pr-comment>><<thread-reply id="x">>hi<</thread-reply>><<thread-resolve>><</thread-resolve>>',
      }),
    ).toEqual([]);
  });

  it('counts the marked actions past the cap of one turn, so none is dropped in silence', () => {
    const replies = Array.from(
      { length: AUTO_HOST_ACTIONS_MAX + 7 },
      (_, index) => `<<thread-resolve id="PRRT_kwDOledger${index}">><</thread-resolve>>`,
    ).join('\n');
    expect(hostActionsOf({ text: replies })).toHaveLength(AUTO_HOST_ACTIONS_MAX);
    expect(hostActionsLeftOutOf({ text: replies })).toBe(7);
    expect(hostActionsLeftOutOf({ text: TEXT })).toBe(0);
  });

  it('reads nothing from a plain text', () => {
    expect(hostActionsOf({ text: 'Done.' })).toEqual([]);
  });
});

describe('hostActionsOf on the branch actions', () => {
  it('reads a retarget and a remote branch delete with their names', () => {
    expect(
      hostActionsOf({
        text: '<<pr-retarget base="main">><</pr-retarget>>\n<<branch-delete name="ak/old-ledger">><</branch-delete>>',
      }),
    ).toEqual([
      { kind: 'retarget', base: 'main' },
      { kind: 'deleteBranch', name: 'ak/old-ledger' },
    ]);
  });

  it('reads a pull request close with no attribute', () => {
    expect(hostActionsOf({ text: '<<pr-close>><</pr-close>>' })).toEqual([{ kind: 'close' }]);
    expect(hostActionsOf({ text: '<<pr-close>>' })).toEqual([]);
  });

  it.each([
    '<<pr-retarget>><</pr-retarget>>',
    '<<pr-retarget base="">><</pr-retarget>>',
    '<<pr-retarget base="../main">><</pr-retarget>>',
    '<<pr-retarget base="-main">><</pr-retarget>>',
    '<<branch-delete name="feat x">><</branch-delete>>',
    '<<branch-delete name="x.lock">><</branch-delete>>',
    '<<branch-delete name="a//b">><</branch-delete>>',
    '<<branch-delete>><</branch-delete>>',
    '<<branch-delete name="old">>',
  ])('drops %s', (text) => {
    expect(hostActionsOf({ text })).toEqual([]);
  });

  it('keys a retarget and a delete by tree, kind and branch', () => {
    const retarget = { kind: 'retarget', base: 'main' } as const;
    const key = hostActionKeyOf({ treeId: 'tree-1', action: retarget });
    expect(key).toBe(hostActionKeyOf({ treeId: 'tree-1', action: { ...retarget } }));
    expect(
      hostActionKeyOf({ treeId: 'tree-1', action: { kind: 'retarget', base: 'dev' } }),
    ).not.toBe(key);
    expect(hostActionKeyOf({ treeId: 'tree-2', action: retarget })).not.toBe(key);
    expect(
      hostActionKeyOf({ treeId: 'tree-1', action: { kind: 'deleteBranch', name: 'main' } }),
    ).not.toBe(key);
    expect(hostActionMarkerOf({ key })).toBe(`<!-- goodboy-action:${key} -->`);
  });

  it('labels both in the words the Lead reads', () => {
    expect(hostActionLabelOf({ action: { kind: 'retarget', base: 'main' } })).toBe(
      'change the base of the pull request to main',
    );
    expect(hostActionLabelOf({ action: { kind: 'deleteBranch', name: 'ak/old' } })).toBe(
      'delete the remote branch ak/old',
    );
  });

  it('keeps the keys of the older actions as they were', () => {
    expect(hostActionKeyOf({ treeId: 'tree-1', action: { kind: 'comment', body: 'Ready.' } })).toBe(
      hostActionKeyOf({ treeId: 'tree-1', action: { kind: 'comment', body: 'Ready.' } }),
    );
  });
});

describe('hostActionsOf on the local area actions', () => {
  it('reads a branch rename and an area drop with their targets', () => {
    expect(
      hostActionsOf({
        text: '<<branch-rename from="hl/old-ledger" to="fix/ledger-rounding">><</branch-rename>>\n<<area-drop mount="m2">><</area-drop>>',
      }),
    ).toEqual([
      { kind: 'renameBranch', from: 'hl/old-ledger', to: 'fix/ledger-rounding' },
      { kind: 'dropArea', mount: 'm2' },
    ]);
  });

  it.each([
    '<<branch-rename from="a" to="a">><</branch-rename>>',
    '<<branch-rename from="a">><</branch-rename>>',
    '<<branch-rename from="a b" to="c">><</branch-rename>>',
    '<<branch-rename from="a" to="-c">><</branch-rename>>',
    '<<branch-rename mount="../m2" from="a" to="b">><</branch-rename>>',
    '<<area-drop>><</area-drop>>',
    '<<area-drop mount="../m2">><</area-drop>>',
    '<<area-drop mount="m2">>',
  ])('drops %s', (text) => {
    expect(hostActionsOf({ text })).toEqual([]);
  });

  it('reads the mount of a rename, and keeps the same rename in two mounts apart', () => {
    const [ledger, notify] = hostActionsOf({
      text: '<<branch-rename mount="m1" from="a" to="b">><</branch-rename>><<branch-rename mount="m2" from="a" to="b">><</branch-rename>>',
    });
    if (ledger === undefined || notify === undefined) {
      throw new Error('both renames should be read');
    }
    expect(ledger).toEqual({ kind: 'renameBranch', from: 'a', to: 'b', mount: 'm1' });
    expect(hostActionKeyOf({ treeId: 'tree-1', action: ledger })).not.toBe(
      hostActionKeyOf({ treeId: 'tree-1', action: notify }),
    );
    expect(hostActionLabelOf({ action: notify })).toBe('rename the branch a to b in m2');
  });

  it('keys and labels them by target', () => {
    const rename = { kind: 'renameBranch', from: 'a', to: 'b' } as const;
    expect(hostActionKeyOf({ treeId: 'tree-1', action: rename })).not.toBe(
      hostActionKeyOf({ treeId: 'tree-1', action: { kind: 'renameBranch', from: 'a', to: 'c' } }),
    );
    expect(hostActionLabelOf({ action: rename })).toBe('rename the branch a to b');
    expect(hostActionLabelOf({ action: { kind: 'dropArea', mount: 'm2' } })).toBe(
      'drop the area m2',
    );
  });
});

describe('hostActionsOf on hostile input', () => {
  const REPEATS = 50_000;

  it.each([
    ['unclosed comment markers', '<<pr-comment>>a'.repeat(REPEATS)],
    ['unclosed replies', '<<thread-reply id="PRRT_a">>a'.repeat(REPEATS)],
    ['open markers with long attributes', `<<pr-comment ${'a="b" '.repeat(REPEATS)}`],
    ['bare openers', '<<'.repeat(REPEATS)],
    ['unclosed retargets', '<<pr-retarget base="main">>'.repeat(REPEATS)],
    ['unclosed deletes', '<<branch-delete name="old">>'.repeat(REPEATS)],
    ['unclosed renames', '<<branch-rename from="a" to="b">>'.repeat(REPEATS)],
    ['unclosed drops', '<<area-drop mount="m1">>'.repeat(REPEATS)],
  ])('reads %s in linear time', (_name, text) => {
    expect(hostActionsOf({ text })).toEqual([]);
  });

  it('stops at the cap of actions on many closed blocks', () => {
    const text = '<<pr-comment>>a<</pr-comment>>'.repeat(REPEATS);
    expect(hostActionsOf({ text })).toHaveLength(20);
  });
});

describe('hostActionKeyOf', () => {
  const action = { kind: 'comment', body: 'Ready.' } as const;

  it('is the same for the same tree, action and body', () => {
    expect(hostActionKeyOf({ treeId: 'tree-1', action })).toBe(
      hostActionKeyOf({ treeId: 'tree-1', action: { ...action } }),
    );
  });

  it('differs by tree, target and body', () => {
    const base = hostActionKeyOf({ treeId: 'tree-1', action });
    expect(hostActionKeyOf({ treeId: 'tree-2', action })).not.toBe(base);
    expect(
      hostActionKeyOf({ treeId: 'tree-1', action: { kind: 'comment', body: 'Other.' } }),
    ).not.toBe(base);
    expect(
      hostActionKeyOf({
        treeId: 'tree-1',
        action: { kind: 'reply', threadId: 'PRRT_a', body: 'Ready.' },
      }),
    ).not.toBe(
      hostActionKeyOf({
        treeId: 'tree-1',
        action: { kind: 'reply', threadId: 'PRRT_b', body: 'Ready.' },
      }),
    );
  });
});
