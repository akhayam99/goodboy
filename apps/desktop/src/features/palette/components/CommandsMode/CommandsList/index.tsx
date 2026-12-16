import type { Ref } from 'react';
import { EmptyLine, Eyebrow, ScrollFade, SkeletonRow, SkeletonSwap } from '@goodboy/ui';
import type { CommandSection } from '../../../commandList';
import type { PaletteEntry } from '../../../types';
import { CommandRowView } from '../CommandRowView';
import {
  PALETTE_LIST_BOTTOM_PX,
  PALETTE_LIST_TOP_PX,
  paletteSectionHeightOf,
} from '../paletteBodyLayout';
import { NAMES } from '../../../../../shared/utils/names';

const PALETTE_SKELETON_ROWS = [0, 1, 2];

const SECTION_TITLE_BOX_PX = 24;

type RowParams = { readonly id: string };

type NoMatch = {
  readonly query: string;
  readonly hint: string | null;
};

type Props = {
  readonly listRef: Ref<HTMLUListElement>;
  readonly listboxId: string;
  readonly maxHeight: number | null;
  readonly sections: ReadonlyArray<CommandSection>;
  readonly selectedKey: string | null;
  readonly isLoaded: boolean;
  readonly gateKey: string;
  readonly notice: string | null;
  readonly noMatch: NoMatch | null;
  readonly optionId: (params: RowParams) => string;
  readonly onSelect: (params: RowParams) => void;
  readonly onRun: (entry: PaletteEntry) => void;
};

export const CommandsList = ({
  listRef,
  listboxId,
  maxHeight,
  sections,
  selectedKey,
  isLoaded,
  gateKey,
  notice,
  noMatch,
  optionId,
  onSelect,
  onRun,
}: Props) => (
  <div
    className="flex min-h-0 min-w-0 flex-1 flex-col"
    style={maxHeight === null ? undefined : { maxHeight }}
  >
    <ScrollFade className="min-h-0 min-w-0 flex-1" fadeFrom="floating">
      <ul
        ref={listRef}
        id={listboxId}
        role="listbox"
        aria-label={NAMES.commands}
        aria-busy={!isLoaded}
        className="flex flex-col"
        style={{ paddingTop: PALETTE_LIST_TOP_PX, paddingBottom: PALETTE_LIST_BOTTOM_PX }}
      >
        {notice === null ? null : (
          <li
            role="presentation"
            data-palette-voice-unloaded=""
            className="flex h-8 shrink-0 items-center px-default"
          >
            <p className="min-w-0 truncate text-meta text-faint-foreground">{notice}</p>
          </li>
        )}
        {noMatch === null ? null : (
          <li role="presentation" className="flex h-8 shrink-0 items-center px-default">
            <EmptyLine>Nothing matches “{noMatch.query}”.</EmptyLine>
          </li>
        )}
        {sections.length === 0 && noMatch === null ? (
          <li
            role={isLoaded ? 'presentation' : 'option'}
            aria-selected={isLoaded ? undefined : false}
            aria-disabled={isLoaded ? undefined : true}
            className="px-default"
          >
            <SkeletonSwap
              gateKey={gateKey}
              isLoaded={isLoaded}
              skeleton={PALETTE_SKELETON_ROWS.map((row) => (
                <SkeletonRow key={row} label="Loading commands" />
              ))}
            >
              <EmptyLine>Nothing to do here yet</EmptyLine>
            </SkeletonSwap>
          </li>
        ) : (
          sections.flatMap((section, sectionIndex) => [
            ...(section.title === null
              ? []
              : [
                  <li
                    key={`section:${section.title}`}
                    role="presentation"
                    className="flex shrink-0 flex-col justify-end px-default"
                    style={{ height: paletteSectionHeightOf({ sectionIndex }) }}
                  >
                    <div style={{ height: SECTION_TITLE_BOX_PX }}>
                      <Eyebrow label={section.title} muted />
                    </div>
                  </li>,
                ]),
            ...section.rows.map((row) => (
              <CommandRowView
                key={`${sectionIndex}:${row.item.key}`}
                row={row}
                id={optionId({ id: row.item.key })}
                isSelected={row.item.key === selectedKey}
                onHover={() => onSelect({ id: row.item.key })}
                onRun={() => onRun(row.item)}
              />
            )),
          ])
        )}
        {noMatch?.hint == null ? null : (
          <li role="presentation" className="flex h-8 shrink-0 items-center px-default">
            <p className="min-w-0 truncate text-meta text-faint-foreground">{noMatch.hint}</p>
          </li>
        )}
      </ul>
    </ScrollFade>
  </div>
);
