import type { ReactNode } from 'react';

type Props = {
  readonly facts: string;
  readonly title: string | null;
  readonly contents?: ReactNode;
};

export const PrintLetterhead = ({ facts, title, contents }: Props) => (
  <header className="print-letterhead">
    <div className="print-eyebrow">
      <p className="print-facts">{facts}</p>
      {contents}
    </div>
    {title === null ? null : <h2 className="print-title">{title}</h2>}
  </header>
);
