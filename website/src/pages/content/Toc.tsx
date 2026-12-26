import type { TocItem } from './TocItem';

type Props = {
  readonly items: readonly TocItem[];
};

export const Toc = ({ items }: Props) => (
  <nav className="cpToc" aria-label="On this page" data-toc="">
    <p className="cpSideTitle">On this page</p>
    <ol>
      {items.map((item) => (
        <li key={item.id}>
          <a href={`#${item.id}`}>{item.title}</a>
        </li>
      ))}
    </ol>
  </nav>
);
