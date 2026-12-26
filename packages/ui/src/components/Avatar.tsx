import { useContext, useEffect, useState } from 'react';
import { cn } from '../cn';
import { ICON_SIZE } from '../iconSize';
import { UserRound } from '../icons';
import { initialsOf } from '../initialsOf';
import { personHueOf } from '../personHueOf';
import { personToneOf } from '../personToneOf';
import { tintClasses } from '../tint';
import { RemoteImageAvatarLoaderContext } from './RemoteImage/loaderContext';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';

type AvatarShape = 'round' | 'square';

type Props = {
  readonly url: string | null;
  readonly alt: string;
  readonly size?: AvatarSize;
  readonly initialsSource?: string;
  readonly initialsCount?: 1 | 2;
  readonly look?: 'hue' | 'tone';
  readonly shape?: AvatarShape;
  readonly picture?: string | null;
};

type Result = {
  readonly url: string;
  readonly dataUri: string | null;
};

const DIMENSION_CLASS: Record<AvatarSize, string> = {
  xs: 'h-4 w-4',
  sm: 'h-5 w-5',
  md: 'h-6 w-6',
  lg: 'h-7 w-7',
  xl: 'h-8 w-8',
  '2xl': 'h-10 w-10',
  '3xl': 'h-12 w-12',
};

const FALLBACK_TEXT_CLASS: Record<AvatarSize, string> = {
  xs: 'text-chip',
  sm: 'text-meta',
  md: 'text-meta',
  lg: 'text-meta',
  xl: 'text-meta',
  '2xl': 'text-ui',
  '3xl': 'text-heading',
};

const SQUARE_CLASS: Record<AvatarSize, string> = {
  xs: 'rounded-sm',
  sm: 'rounded-md',
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-lg',
  '2xl': 'rounded-lg',
  '3xl': 'rounded-lg',
};

const MONOGRAM_CLASS = 'inline-flex shrink-0 items-center justify-center font-semibold';

const GLYPH_SIZE: Record<AvatarSize, number> = {
  xs: ICON_SIZE.mark,
  sm: ICON_SIZE.row,
  md: ICON_SIZE.control,
  lg: ICON_SIZE.control,
  xl: ICON_SIZE.control,
  '2xl': ICON_SIZE.hero,
  '3xl': ICON_SIZE.hero,
};

export const Avatar = ({
  url,
  alt,
  size = 'sm',
  initialsSource = alt,
  initialsCount = 1,
  look = 'hue',
  shape = 'round',
  picture = null,
}: Props) => {
  const load = useContext(RemoteImageAvatarLoaderContext);
  const [result, setResult] = useState<Result | null>(null);
  const address = url ?? '';
  const dimension = cn(
    DIMENSION_CLASS[size],
    shape === 'square' ? SQUARE_CLASS[size] : 'rounded-full',
  );
  const givenPicture = picture?.startsWith('data:image/') === true ? picture : null;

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

  const loadedPicture = result != null && result.url === address ? result.dataUri : null;
  const dataUri = givenPicture ?? loadedPicture;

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
      className={cn(
        'shrink-0',
        dimension,
        shape === 'square' && 'border border-border-soft object-cover',
      )}
    />
  );
};
