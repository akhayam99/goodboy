type Props = {
  readonly eyebrowLabel: string;
  readonly dateLabel: string;
  readonly title: string | null;
};

export const PrintLetterhead = ({ eyebrowLabel, dateLabel, title }: Props) => (
  <header className="print-letterhead">
    <div className="print-eyebrow">
      <span className="print-kind">{eyebrowLabel}</span>
      {dateLabel.length > 0 ? <span className="print-date">{dateLabel}</span> : null}
    </div>
    {title === null ? null : <h2 className="print-title">{title}</h2>}
  </header>
);
