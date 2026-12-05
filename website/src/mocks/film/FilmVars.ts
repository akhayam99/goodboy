import type { CSSProperties } from 'react';

export type FilmVars = CSSProperties & Readonly<Record<`--${string}`, string | number>>;
