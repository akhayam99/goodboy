import type { CSSProperties } from 'react';

const CURSOR_SIZE = 20;

const PLACE: CSSProperties = {
  position: 'absolute',
  right: 56,
  top: 22,
  width: CURSOR_SIZE,
  height: CURSOR_SIZE,
  pointerEvents: 'none',
  filter: 'drop-shadow(0 1px 1.5px rgb(0 0 0 / 0.35))',
};

export const HeroPickCursor = () => (
  <svg aria-hidden viewBox="0 0 20 20" style={PLACE}>
    <path
      d="M3 1.5 L3 15.5 L6.6 12.4 L9.2 18.4 L11.6 17.4 L9.0 11.5 L13.8 11.5 Z"
      fill="rgb(255 255 255)"
      stroke="rgb(20 22 28)"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  </svg>
);
