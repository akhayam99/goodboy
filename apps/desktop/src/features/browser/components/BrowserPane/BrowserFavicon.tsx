import { useState } from 'react';
import { cn, tintClasses } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { hostOf } from '../../hostOf';
import { originOf } from '../../originOf';
import { BrowserLentDot } from './BrowserLentDot';

type Props = {
  readonly url: string;
  readonly isPin?: boolean;
  readonly isAsleep?: boolean;
  readonly isLent?: boolean;
};

const PIN_TINT = tintClasses('info');

export const BrowserFavicon = ({ url, isPin = false, isAsleep = false, isLent = false }: Props) => {
  const origin = originOf({ url });
  const src = useAppStore((state) =>
    origin === null ? null : (state.browserFavicons[origin] ?? null),
  );
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  const letter = hostOf({ url }).charAt(0).toUpperCase();
  const icon =
    src !== null && src !== brokenSrc ? (
      <img
        alt=""
        aria-hidden
        src={src}
        draggable={false}
        onError={() => setBrokenSrc(src)}
        className={cn('size-4 shrink-0 rounded-sm object-contain', isAsleep && 'opacity-50')}
      />
    ) : (
      <span
        aria-hidden
        className={cn(
          'flex size-4 shrink-0 items-center justify-center rounded-sm text-chip',
          isPin ? cn(PIN_TINT.bg, PIN_TINT.text) : 'bg-muted text-muted-foreground',
          isAsleep && 'opacity-50',
        )}
      >
        {letter === '' ? '?' : letter}
      </span>
    );
  if (!isLent) {
    return icon;
  }
  return (
    <span className="relative flex shrink-0">
      {icon}
      <BrowserLentDot />
    </span>
  );
};
