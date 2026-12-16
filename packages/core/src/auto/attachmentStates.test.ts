import { describe, expect, it } from 'vitest';
import type { MessageAttachment } from '@goodboy/types';
import {
  AUTO_ATTACH_MAX,
  EMPTY_ATTACHMENT_REPORT,
  attachmentStateOf,
  attachmentsCitedIn,
  attachmentsForChildOf,
  attachmentsOutlineOf,
  attachmentsResolvedBy,
} from './attachmentStates';
import { parseChildClosing } from './closing';

type ShotParams = {
  readonly id: string;
  readonly fileName?: string;
};

const shot = ({ id, fileName = `${id}.png` }: ShotParams): MessageAttachment => ({
  id,
  kind: 'image',
  fileName,
  mimeType: 'image/png',
  relPath: `attachments/${id}-${fileName}`,
});

const NONE: ReadonlySet<string> = new Set();

type SelectParams = {
  readonly candidates: ReadonlyArray<MessageAttachment>;
  readonly resolved?: ReadonlyArray<string>;
  readonly planned?: ReadonlyArray<string>;
  readonly names?: ReadonlyArray<string>;
  readonly stepText?: string | null;
};

const select = (params: SelectParams) =>
  attachmentsForChildOf({
    candidates: params.candidates,
    resolvedIds: params.resolved === undefined ? NONE : new Set(params.resolved),
    plannedIds: params.planned === undefined ? NONE : new Set(params.planned),
    names: params.names ?? null,
    stepText: params.stepText ?? null,
  }).attached.map((attachment) => attachment.id);

const A = shot({ id: 'a1', fileName: 'checkout-error.png' });
const B = shot({ id: 'b2', fileName: 'ledger-diff.png' });
const C = shot({ id: 'c3', fileName: 'harborline-nav.png' });

describe('which attachments a child gets', () => {
  it('gives only the open ones by default', () => {
    expect(select({ candidates: [A, B, C], resolved: ['a1'], planned: ['c3'] })).toEqual(['b2']);
  });

  it('lets an explicit pass win, by id or by file name, resolved ones included', () => {
    expect(
      select({ candidates: [A, B, C], resolved: ['a1'], names: ['a1', 'ledger-diff.png'] }),
    ).toEqual(['a1', 'b2']);
  });

  it('gives a planned one only to a step of the plan that references it', () => {
    const planned = ['c3'];
    expect(select({ candidates: [A, C], planned })).toEqual(['a1']);
    expect(
      select({ candidates: [A, C], planned, stepText: 'Rebuild the nav as in x.png' }),
    ).toEqual(['a1']);
    expect(
      select({
        candidates: [A, C],
        planned,
        stepText: 'Rebuild the nav as in harborline-nav.png',
      }),
    ).toEqual(['a1', 'c3']);
  });

  it('caps the automatic ones at the newest few and reports the held back', () => {
    const many = Array.from({ length: AUTO_ATTACH_MAX + 2 }, (_, index) =>
      shot({ id: `s${index}` }),
    );
    const picked = attachmentsForChildOf({
      candidates: many,
      resolvedIds: NONE,
      plannedIds: NONE,
      names: null,
      stepText: null,
    });
    expect(picked.attached).toHaveLength(AUTO_ATTACH_MAX);
    expect(picked.heldBack.map((entry) => entry.id)).toEqual(['s0', 's1']);
  });

  it('derives the state from the resolved and planned sets', () => {
    expect(
      attachmentStateOf({ attachment: A, resolvedIds: new Set(['a1']), plannedIds: NONE }),
    ).toBe('resolved');
    expect(
      attachmentStateOf({ attachment: A, resolvedIds: NONE, plannedIds: new Set(['a1']) }),
    ).toBe('planned');
    expect(attachmentStateOf({ attachment: A, resolvedIds: NONE, plannedIds: NONE })).toBe('open');
  });
});

describe('which attachments an agent resolves', () => {
  const report = { addressed: ['checkout-error.png', 'b2'], notRelevant: ['b2'] };

  it('resolves what a writer addressed on a success, and leaves not relevant ones open', () => {
    const resolved = attachmentsResolvedBy({
      role: 'implementer',
      isSuccess: true,
      given: [A, B, C],
      report,
    });
    expect(resolved.map((entry) => entry.id)).toEqual(['a1']);
  });

  it('changes nothing on a failed, stopped or refused run', () => {
    expect(
      attachmentsResolvedBy({ role: 'implementer', isSuccess: false, given: [A], report }),
    ).toEqual([]);
  });

  it('changes nothing for a reading role, even on a success', () => {
    for (const role of ['scout', 'reviewer', 'investigator', 'planner', 'tester'] as const) {
      expect(attachmentsResolvedBy({ role, isSuccess: true, given: [A], report })).toEqual([]);
    }
  });

  it('changes nothing when the agent says nothing', () => {
    expect(
      attachmentsResolvedBy({
        role: 'docs',
        isSuccess: true,
        given: [A, B],
        report: EMPTY_ATTACHMENT_REPORT,
      }),
    ).toEqual([]);
  });

  it('ignores a name the agent was never given', () => {
    expect(
      attachmentsResolvedBy({
        role: 'ci-fixer',
        isSuccess: true,
        given: [A],
        report: { addressed: ['other.png'], notRelevant: [] },
      }),
    ).toEqual([]);
  });
});

describe('the report on the closing line', () => {
  it('reads addressed and not_relevant from the step-done line', () => {
    const closing = parseChildClosing({
      text: '<<outcome>>Fixed it.<</outcome>>\n<<step-done id="agent-1" addressed="a1, checkout-error.png" not_relevant="b2">>',
      childAgentId: 'agent-1',
    });
    expect(closing.attachments).toEqual({
      addressed: ['a1', 'checkout-error.png'],
      notRelevant: ['b2'],
    });
  });

  it('reads nothing from a returned closing or a missing one', () => {
    expect(
      parseChildClosing({
        text: '<<step-done id="agent-1" status="returned" needs="shell" addressed="a1">>',
        childAgentId: 'agent-1',
      }).attachments,
    ).toEqual(EMPTY_ATTACHMENT_REPORT);
    expect(parseChildClosing({ text: 'no closing', childAgentId: 'agent-1' }).attachments).toEqual(
      EMPTY_ATTACHMENT_REPORT,
    );
  });
});

describe('what the Lead sees', () => {
  it('lists open and planned attachments by id and name, never a resolved one', () => {
    const outline = attachmentsOutlineOf({
      candidates: [A, B, C],
      resolvedIds: new Set(['a1']),
      plannedIds: new Set(['c3']),
    });
    expect(outline).toContain('b2: ledger-diff.png (open)');
    expect(outline).toContain('c3: harborline-nav.png (planned)');
    expect(outline).not.toContain('checkout-error.png');
  });

  it('says nothing when none is in play', () => {
    expect(
      attachmentsOutlineOf({ candidates: [A], resolvedIds: new Set(['a1']), plannedIds: NONE }),
    ).toBeNull();
  });
});

describe('citing an image in a plan', () => {
  it('does not take a longer file name for the shorter one', () => {
    const candidates = [
      shot({ id: 'a1', fileName: 'banner.png' }),
      shot({ id: 'a2', fileName: 'old-banner.png' }),
    ];

    const cited = attachmentsCitedIn({ candidates, text: 'restyle old-banner.png on Harborline' });

    expect(cited.map((attachment) => attachment.id)).toEqual(['a2']);
  });

  it('gives no image when the Lead names an empty list', () => {
    const candidates = [shot({ id: 'a1', fileName: 'banner.png' })];

    const selection = attachmentsForChildOf({
      candidates,
      resolvedIds: new Set(),
      plannedIds: new Set(),
      names: [],
      stepText: null,
    });

    expect(selection.attached).toEqual([]);
  });
});
