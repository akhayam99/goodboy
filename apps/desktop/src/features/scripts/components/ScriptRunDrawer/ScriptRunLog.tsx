import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, ScrollFade, appScrollTo } from '@goodboy/ui';

import { LinkedLogText, type LogFileLink } from './LinkedLogText';
import { splitLogLines } from './splitLogLines';

type Props = {
  readonly stdout: string;
  readonly stderr: string;
  readonly placeholder: string | null;
  readonly onOpenFile?: ((link: LogFileLink) => void) | null;
};

const BOTTOM_SLACK_PX = 4;

export const ScriptRunLog = ({ stdout, stderr, placeholder, onOpenFile = null }: Props) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [isFollowing, setIsFollowing] = useState(true);
  const lines = useMemo(() => splitLogLines({ stdout, stderr }), [stderr, stdout]);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!isFollowing || viewport === null) {
      return;
    }
    appScrollTo({ viewport, top: viewport.scrollHeight });
  }, [isFollowing, lines]);

  const onViewportScroll = () => {
    const viewport = viewportRef.current;
    if (viewport === null) {
      return;
    }
    const distance = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
    setIsFollowing(distance <= BOTTOM_SLACK_PX);
  };

  const jumpToLatest = () => {
    const viewport = viewportRef.current;
    if (viewport !== null) {
      appScrollTo({ viewport, top: viewport.scrollHeight });
    }
    setIsFollowing(true);
  };

  return (
    <div className="relative flex min-h-40 flex-1 flex-col">
      <ScrollFade
        className="min-h-0 flex-1 rounded-md bg-subtle"
        viewportClassName="px-3 py-2"
        fadeFrom="subtle"
        fadeSize={24}
        viewportRef={viewportRef}
        onViewportScroll={onViewportScroll}
      >
        {lines.length === 0 && placeholder !== null ? (
          <p className="text-meta text-muted-foreground">{placeholder}</p>
        ) : (
          <pre
            aria-label="Script output"
            className="flex flex-col min-w-0 whitespace-pre-wrap break-words font-mono text-meta text-foreground"
          >
            {lines.map((line, index) =>
              line.stream === 'stderr' ? (
                <span
                  key={index}
                  data-stream="stderr"
                  className="flex gap-tight border-l-2 border-danger pl-2"
                >
                  <span aria-hidden className="shrink-0 text-faint-foreground">
                    err
                  </span>
                  <span className="min-w-0">
                    <LinkedLogText text={line.text} onOpenFile={onOpenFile} />
                  </span>
                </span>
              ) : (
                <span key={index}>
                  {line.text === '' ? (
                    ' '
                  ) : (
                    <LinkedLogText text={line.text} onOpenFile={onOpenFile} />
                  )}
                </span>
              ),
            )}
          </pre>
        )}
      </ScrollFade>
      {isFollowing ? null : (
        <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
          <Button
            variant="secondary"
            size="sm"
            className="pointer-events-auto"
            onClick={jumpToLatest}
          >
            <ArrowDown size={ICON_SIZE.row} aria-hidden />
            Scroll to latest
          </Button>
        </div>
      )}
    </div>
  );
};
