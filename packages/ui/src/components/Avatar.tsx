import { useContext, useEffect, useState } from 'react';
import { cn } from '../cn';
import { ICON_SIZE } from '../iconSize';
import { UserRound } from '../icons';
import { initialsOf } from '../initialsOf';
import { personHueOf } from '../personHueOf';
import { personToneOf } from '../personToneOf';
import { tintClasses } from '../tint';
import { RemoteImageAvatarLoaderContext } from './RemoteImage/loaderContext';

type AvatarSize = 'xs' | 'sm' | 'md';

type Props = {
  readonly url: string | null;
  readonly alt: string;
  readonly size?: AvatarSize;
  readonly initialsSource?: string;
  readonly initialsCount?: 1 | 2;
  readonly look?: 'hue' | 'tone';
};

type Result = {
  readonly url: string;
  readonly dataUri: string | null;
};

const DIMENSION_CLASS: Record<AvatarSize, string> = {
  xs: 'h-4 w-4',
  sm: 'h-5 w-5',
  md: 'h-6 w-6',
};

const FALLBACK_TEXT_CLASS: Record<AvatarSize, string> = {
  xs: 'text-chip',
  sm: 'text-meta',
  md: 'text-meta',
};

const MONOGRAM_CLASS =
  'inline-flex shrink-0 items-center justify-center rounded-full font-semibold';

const GLYPH_SIZE: Record<AvatarSize, number> = {
  xs: ICON_SIZE.mark,
  sm: ICON_SIZE.row,
  md: ICON_SIZE.control,
};

export const Avatar = ({
  url,
  alt,
  size = 'sm',
  initialsSource = alt,
  initialsCount = 1,
  look = 'hue',
}: Props) => {
  const load = useContext(RemoteImageAvatarLoaderContext);
  const [result, setResult] = useState<Result | null>(null);
  const address = url ?? '';
  const dimension = DIMENSION_CLASS[size];

  useEffect(() => {
    if (address === '' || load == null) {
      return;
    }
    let isCurrent = true;
    load({ url: address })
      .then((dataUri) => {
        if (isCurrent) {
          setResult({ url: address, dataUri: dataUri.startsWith('data:') ? dataUri : null });
        }
      })
      .catch(() => {
        if (isCurrent) {
          setResult({ url: address, dataUri: null });
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [address, load]);

  const dataUri = result != null && result.url === address ? result.dataUri : null;

  if (dataUri == null) {
    const initials = initialsOf({ name: initialsSource, count: initialsCount });
    if (look === 'tone') {
      const tinted = tintClasses(
        initials === '' ? 'neutral' : personToneOf({ name: initialsSource }),
      );
      return (
        <span
          aria-hidden
          data-avatar="tone"
          className={cn(
            MONOGRAM_CLASS,
            tinted.bg,
            tinted.text,
            dimension,
            initials.length > 1 ? 'text-chip' : FALLBACK_TEXT_CLASS[size],
          )}
        >
          {initials === '' ? <UserRound size={GLYPH_SIZE[size]} aria-hidden /> : initials}
        </span>
      );
    }
    const hue = personHueOf({ login: initialsSource });
    return (
      <span
        aria-hidden
        style={{
          backgroundColor: `oklch(var(--avatar-fill-lightness) var(--avatar-fill-chroma) ${hue})`,
          color: `oklch(var(--avatar-ink-lightness) var(--avatar-ink-chroma) ${hue})`,
        }}
        className={cn(MONOGRAM_CLASS, dimension, FALLBACK_TEXT_CLASS[size])}
      >
        {initials !== '' ? initials : '?'}
      </span>
    );
  }

  return (
    <img
      src={dataUri}
      alt={alt}
      aria-hidden={alt === '' ? true : undefined}
      onError={() => setResult({ url: address, dataUri: null })}
      className={cn('shrink-0 rounded-full', dimension)}
    />
  );
};
