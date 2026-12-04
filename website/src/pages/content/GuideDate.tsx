import { formatDate } from './formatDate';

type Props = {
  readonly updated: string;
};

export const GuideDate = ({ updated }: Props) => (
  <time className="cpDate" dateTime={updated}>
    Last updated {formatDate(updated)}
  </time>
);
