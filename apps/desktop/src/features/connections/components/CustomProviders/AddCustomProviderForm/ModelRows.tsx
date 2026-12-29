import { useRef } from 'react';
import { ScrollFade } from '@goodboy/ui';
import { useVirtualRows } from '../../../../../shared/hooks/useVirtualRows';
import type { DraftModel } from './draftModels';
import { ModelRow, type DraftPatchParams } from './ModelRow';

const ROW_PX = 32;
const VIRTUAL_FROM = 60;

type Props = {
  readonly drafts: ReadonlyArray<DraftModel>;
  readonly onPatch: (params: DraftPatchParams) => void;
};

export const ModelRows = ({ drafts, onPatch }: Props) => {
  const listRef = useRef<HTMLDivElement>(null);
  const isVirtual = drafts.length > VIRTUAL_FROM;
  const { start, end } = useVirtualRows({
    count: drafts.length,
    rowHeight: ROW_PX,
    anchorRef: listRef,
    isEnabled: isVirtual,
  });
  return (
    <div className="flex flex-col gap-1" role="group" aria-label="Models">
      <div className="grid grid-cols-[1.5rem_1fr_6rem_6rem] items-center gap-tight px-0.5 text-meta text-faint-foreground">
        <span />
        <span>Model</span>
        <span>In, per 1M</span>
        <span>Out, per 1M</span>
      </div>
      <ScrollFade
        className="max-h-96"
        viewportClassName="p-0.5"
        fadeFrom="subtle"
        isPageScroller={false}
      >
        <div
          ref={listRef}
          className="flex flex-col gap-1"
          style={
            isVirtual
              ? { paddingTop: start * ROW_PX, paddingBottom: (drafts.length - end) * ROW_PX }
              : undefined
          }
        >
          {drafts.slice(start, end).map((draft) => (
            <ModelRow key={draft.id} draft={draft} onPatch={onPatch} />
          ))}
        </div>
      </ScrollFade>
    </div>
  );
};
