import { useRef, type MouseEvent, type ReactNode } from 'react';

const CLOSING = 'data-closing';
const CLOSE_MS = 360;
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

type Props = {
  readonly question: string;
  readonly children: ReactNode;
};

type ClickParams = {
  readonly event: MouseEvent<HTMLElement>;
};

export const FaqItem = ({ question, children }: Props) => {
  const itemRef = useRef<HTMLDetailsElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleClick = ({ event }: ClickParams) => {
    const item = itemRef.current;
    if (item === null || !item.open || window.matchMedia(REDUCED_QUERY).matches) {
      return;
    }
    event.preventDefault();
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
      item.removeAttribute(CLOSING);
      return;
    }
    item.setAttribute(CLOSING, '');
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      item.open = false;
      item.removeAttribute(CLOSING);
    }, CLOSE_MS);
  };

  return (
    <details className="faqItem" ref={itemRef}>
      <summary onClick={(event) => handleClick({ event })}>
        <h3>{question}</h3>
        <span className="faqMark">
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M8 3v10M3 8h10" />
          </svg>
        </span>
      </summary>
      <div className="faqReveal">
        <div className="faqAnswer">{children}</div>
      </div>
    </details>
  );
};
