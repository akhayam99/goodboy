import type { PaletteEntry } from '../../types';

type LayoutParams = {
  readonly hasPreview: boolean;
};

type Layout = {
  readonly previewShown: boolean;
};

export const paletteBodyLayoutOf = ({ hasPreview }: LayoutParams): Layout => ({
  previewShown: hasPreview,
});

export const PALETTE_ROW_PX = 32;
export const PALETTE_SECTION_PX = 24;
export const PALETTE_SECTION_LEAD_PX = 32;
export const PALETTE_LIST_TOP_PX = 16;
export const PALETTE_LIST_BOTTOM_PX = 8;
export const PALETTE_LIST_MAX_PX = 320;

type SectionShape = {
  readonly hasTitle: boolean;
  readonly rowCount: number;
};

type ListHeightParams = {
  readonly sections: ReadonlyArray<SectionShape>;
};

type TitleParams = {
  readonly sectionIndex: number;
};

export const paletteSectionHeightOf = ({ sectionIndex }: TitleParams): number =>
  PALETTE_SECTION_PX + (sectionIndex > 0 ? PALETTE_SECTION_LEAD_PX : 0);

export const paletteListMaxHeightOf = ({ sections }: ListHeightParams): number => {
  const limit = PALETTE_LIST_MAX_PX - PALETTE_LIST_BOTTOM_PX;
  const total =
    sections.reduce(
      (sum, section, sectionIndex) =>
        sum +
        (section.hasTitle ? paletteSectionHeightOf({ sectionIndex }) : 0) +
        section.rowCount * PALETTE_ROW_PX,
      PALETTE_LIST_TOP_PX,
    ) + PALETTE_LIST_BOTTOM_PX;
  if (total <= PALETTE_LIST_MAX_PX) {
    return total;
  }
  let used = PALETTE_LIST_TOP_PX;
  let snapped = used;
  for (const [sectionIndex, section] of sections.entries()) {
    if (section.hasTitle) {
      used += paletteSectionHeightOf({ sectionIndex });
    }
    for (let row = 0; row < section.rowCount; row += 1) {
      if (used + PALETTE_ROW_PX > limit) {
        return snapped + PALETTE_LIST_BOTTOM_PX;
      }
      used += PALETTE_ROW_PX;
      snapped = used;
    }
  }
  return snapped + PALETTE_LIST_BOTTOM_PX;
};

type PreviewParams = {
  readonly entry: PaletteEntry;
};

const OWN_FACT_KINDS: ReadonlySet<string> = new Set(['session', 'agent', 'artifact']);

export const hasOwnPreviewOf = ({ entry }: PreviewParams): boolean =>
  OWN_FACT_KINDS.has(entry.kind) ||
  entry.action?.blockedReason != null ||
  entry.action?.confirm != null;
