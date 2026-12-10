// @vitest-environment node
import { Inbox } from '@goodboy/ui/icons';
import { describe, expect, it } from 'vitest';
import type { SessionId } from '@goodboy/types';
import type { PaletteEntry } from '../../types';
import {
  PALETTE_LIST_BOTTOM_PX,
  PALETTE_LIST_MAX_PX,
  PALETTE_LIST_TOP_PX,
  PALETTE_ROW_PX,
  PALETTE_SECTION_LEAD_PX,
  PALETTE_SECTION_PX,
  hasOwnPreviewOf,
  paletteBodyLayoutOf,
  paletteListMaxHeightOf,
  paletteSectionHeightOf,
} from './paletteBodyLayout';

const entry = (patch: Partial<PaletteEntry>): PaletteEntry => ({
  key: 'entry',
  label: 'Ask in chat',
  kind: 'goto',
  group: 'action',
  icon: Inbox,
  run: () => undefined,
  ...patch,
});

const FRAME_PX = PALETTE_LIST_TOP_PX + PALETTE_LIST_BOTTOM_PX;

describe('paletteBodyLayoutOf', () => {
  it('shows the pane only when there is something to preview', () => {
    expect(paletteBodyLayoutOf({ hasPreview: false })).toEqual({ previewShown: false });
    expect(paletteBodyLayoutOf({ hasPreview: true })).toEqual({ previewShown: true });
  });
});

describe('palette geometry', () => {
  it('keeps every size on the 8 pixel grid', () => {
    [
      PALETTE_ROW_PX,
      PALETTE_SECTION_PX,
      PALETTE_SECTION_LEAD_PX,
      PALETTE_LIST_TOP_PX,
      PALETTE_LIST_BOTTOM_PX,
      PALETTE_LIST_MAX_PX,
    ].forEach((px) => {
      expect(px % 8).toBe(0);
    });
    expect(PALETTE_ROW_PX).toBe(32);
  });

  it('puts 32 above a section title that follows another section and none above the first', () => {
    expect(paletteSectionHeightOf({ sectionIndex: 0 })).toBe(PALETTE_SECTION_PX);
    expect(paletteSectionHeightOf({ sectionIndex: 1 })).toBe(
      PALETTE_SECTION_PX + PALETTE_SECTION_LEAD_PX,
    );
  });
});

describe('paletteListMaxHeightOf', () => {
  it('shrinks to its content when every row fits, with no minimum height', () => {
    expect(paletteListMaxHeightOf({ sections: [{ hasTitle: true, rowCount: 3 }] })).toBe(
      FRAME_PX + PALETTE_SECTION_PX + 3 * PALETTE_ROW_PX,
    );
    expect(paletteListMaxHeightOf({ sections: [{ hasTitle: false, rowCount: 2 }] })).toBe(
      FRAME_PX + 2 * PALETTE_ROW_PX,
    );
  });

  it('ends on a whole 32px row when the list overflows', () => {
    const sections = [
      { hasTitle: true, rowCount: 3 },
      { hasTitle: true, rowCount: 5 },
      { hasTitle: true, rowCount: 6 },
    ];
    const height = paletteListMaxHeightOf({ sections });
    const titles = PALETTE_SECTION_PX + (PALETTE_SECTION_PX + PALETTE_SECTION_LEAD_PX);

    expect(height).toBeLessThanOrEqual(PALETTE_LIST_MAX_PX);
    expect((height - FRAME_PX - titles) % PALETTE_ROW_PX).toBe(0);
  });

  it('never ends on a section title without a row under it', () => {
    const height = paletteListMaxHeightOf({
      sections: [
        { hasTitle: true, rowCount: 8 },
        { hasTitle: true, rowCount: 4 },
      ],
    });

    expect(height).toBe(FRAME_PX + PALETTE_SECTION_PX + 8 * PALETTE_ROW_PX);
  });
});

describe('hasOwnPreviewOf', () => {
  it('hides the pane for a plain command, even with a tag, a detail or a shortcut', () => {
    expect(hasOwnPreviewOf({ entry: entry({}) })).toBe(false);
    expect(hasOwnPreviewOf({ entry: entry({ tag: 'Session' }) })).toBe(false);
    expect(hasOwnPreviewOf({ entry: entry({ detail: 'payments-api' }) })).toBe(false);
    expect(hasOwnPreviewOf({ entry: entry({ shortcut: 'palette.open' }) })).toBe(false);
    expect(hasOwnPreviewOf({ entry: entry({ kind: 'verb' }) })).toBe(false);
  });

  it('shows the pane for an entry with facts of its own', () => {
    const target = { kind: 'session', sessionId: 's-1' as SessionId } as const;

    expect(hasOwnPreviewOf({ entry: entry({ kind: 'session', target }) })).toBe(true);
    expect(hasOwnPreviewOf({ entry: entry({ kind: 'verb', target }) })).toBe(false);
    expect(hasOwnPreviewOf({ entry: entry({ kind: 'artifact' }) })).toBe(true);
  });
});
