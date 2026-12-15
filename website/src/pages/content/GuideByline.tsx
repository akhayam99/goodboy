import { AUTHOR } from '../../lib/AUTHOR';
import { formatDate } from './formatDate';

type Props = {
  readonly updated: string;
};

export const GuideByline = ({ updated }: Props) => (
  <p className="cpDate">
    By <a href={AUTHOR.url}>{AUTHOR.name}</a>, who builds Goodboy. Last updated{' '}
    <time dateTime={updated}>{formatDate(updated)}</time>
  </p>
);
