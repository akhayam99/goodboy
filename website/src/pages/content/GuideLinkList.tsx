import type { Guide } from './Guide';

type Props = {
  readonly guides: readonly Guide[];
  readonly isTitleOnly?: boolean;
};

export const GuideLinkList = ({ guides, isTitleOnly = false }: Props) => (
  <ul className="guideList">
    {guides.map((guide) => (
      <li key={guide.path}>
        <a href={guide.path}>{guide.title}</a>
        {isTitleOnly ? null : <span>{guide.summary}</span>}
      </li>
    ))}
  </ul>
);
