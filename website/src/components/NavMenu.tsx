import './NavMenu.css';
import { useEffect, useRef, useState } from 'react';
import { NavDownload } from './NavDownload';
import { StarButton } from './StarButton';
import type { TrackAttributes } from '../lib/trackAttributes';

export type NavMenuLink = {
  readonly label: string;
  readonly href: string;
  readonly isCurrent?: boolean;
  readonly track?: TrackAttributes;
};

type Props = {
  readonly links: readonly NavMenuLink[];
};

const SHEET_ID = 'nav-menu-sheet';

export const NavMenu = ({ links }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    sheetRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [isOpen]);

  return (
    <span
      className="navMenu"
      ref={rootRef}
      onBlur={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          !rootRef.current?.contains(event.relatedTarget)
        ) {
          setIsOpen(false);
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className="navPill navMenuButton"
        aria-label="Menu"
        aria-expanded={isOpen}
        aria-controls={SHEET_ID}
        onClick={() => setIsOpen((wasOpen) => !wasOpen)}
      >
        <span className="navBars" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>
      <div
        ref={sheetRef}
        id={SHEET_ID}
        tabIndex={-1}
        className="navSheet"
        hidden={!isOpen}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('a')) {
            setIsOpen(false);
          }
        }}
      >
        <nav className="navSheetLinks" aria-label="Menu">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              aria-current={link.isCurrent === true ? 'page' : undefined}
              {...link.track}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="onlyFine">
          <NavDownload isHidden={false} />
        </div>
        <div className="onlyCoarse">
          <StarButton location="nav_sheet" variant="touch" />
        </div>
      </div>
    </span>
  );
};
