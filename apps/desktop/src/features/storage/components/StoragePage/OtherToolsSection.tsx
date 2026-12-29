import { OPEN_FAILED, READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { useEffect } from 'react';
import { Info, Lock, Wrench } from '@goodboy/ui/icons';
import {
  Band,
  BandRow,
  EmptyLine,
  ICON_SIZE,
  SectionHeader,
  Skeleton,
  SkeletonRow,
} from '@goodboy/ui';
import { useAppStore } from '../../../../store';

import { revealInFileManager } from '../../../../shared/lib/reveal';
import { formatBytes } from '../../../../shared/utils/formatBytes';
import type { OtherToolUsage } from '../../otherTools';
import { OtherToolRow } from './OtherToolRow';
import { computerWord } from '../../../../shared/platform/computerWord';

const SHOWN_FROM_BYTES = 100 * 1024 * 1024;

export const OtherToolsSection = () => {
  const otherTools = useAppStore((state) => state.storageOtherTools);
  const loadOtherTools = useAppStore((state) => state.loadOtherTools);
  const cancelOtherTools = useAppStore((state) => state.cancelOtherTools);
  const reportError = useAppStore((state) => state.reportError);

  useEffect(() => {
    void loadOtherTools().catch((error: unknown) =>
      reportError({ recovery: READ_FAILED, title: "Couldn't measure the other tools", error }),
    );
    return () => {
      void cancelOtherTools().catch(() => undefined);
    };
  }, [loadOtherTools, cancelOtherTools, reportError]);

  const shown = otherTools.tools.filter((tool) => tool.bytes >= SHOWN_FROM_BYTES);
  const total = shown.reduce((sum, tool) => sum + tool.bytes, 0);
  const isMeasuring = otherTools.status === 'measuring';

  const onReveal = (tool: OtherToolUsage) =>
    void revealInFileManager({ path: tool.path }).catch((error: unknown) =>
      reportError({
        recovery: OPEN_FAILED,
        title: "Couldn't show the folder",
        error,
      }),
    );

  return (
    <section id="storage-other-tools" aria-label="Other tools" className="flex flex-col gap-2">
      <SectionHeader
        label="Other tools"
        icon={<Wrench size={ICON_SIZE.row} aria-hidden />}
        meta={
          <span className="flex items-center gap-1 text-meta text-faint-foreground">
            <Lock size={ICON_SIZE.control} aria-hidden />
            Read only
          </span>
        }
        action={
          isMeasuring && shown.length === 0 ? (
            <Skeleton className="h-3 w-32 rounded-sm" />
          ) : (
            <span className="text-meta text-faint-foreground">
              {`${formatBytes({ bytes: total })} · not counted in what can go`}
            </span>
          )
        }
      />
      <Band variant="card">
        {shown.length === 0 && isMeasuring ? (
          <>
            <SkeletonRow label="Measuring the other tools" />
            <SkeletonRow label="Measuring the other tools" />
          </>
        ) : shown.length === 0 ? (
          <EmptyLine>No other tool keeps more than 100 MB on this {computerWord()}.</EmptyLine>
        ) : (
          shown.map((tool) => <OtherToolRow key={tool.id} tool={tool} onReveal={onReveal} />)
        )}
        <BandRow>
          <Info size={ICON_SIZE.row} aria-hidden className="shrink-0 text-faint-foreground" />
          <span className="text-meta text-faint-foreground">
            Only sizes and folder names are read, never the files inside. Sizes are each tool's
            saved sessions (transcripts), not worktrees. These tools keep their own history, so
            nothing here is offered for cleanup. Tools under 100 MB are left out.
          </span>
        </BandRow>
      </Band>
    </section>
  );
};
