import { AUTHOR } from '../../lib/AUTHOR';
import { formatDate } from './formatDate';

type Props = {
  readonly published: string;
  readonly updated: string;
};

export const GuideByline = ({ published, updated }: Props) => (
  <p className="cpDate">
    <a href={AUTHOR.url}>{AUTHOR.name}</a> · Published{' '}
    <time dateTime={published}>{formatDate(published)}</time>
    {published === updated ? null : (
      <>
        {' '}
        · Last updated <time dateTime={updated}>{formatDate(updated)}</time>
      </>
    )}
  </p>
);
