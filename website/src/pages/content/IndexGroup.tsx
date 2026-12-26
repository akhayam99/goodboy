type IndexItem = {
  readonly href: string;
  readonly title: string;
  readonly text: string;
};

type Props = {
  readonly id: string;
  readonly title: string;
  readonly items: readonly IndexItem[];
};

export const IndexGroup = ({ id, title, items }: Props) => (
  <section className="ixGroup" aria-labelledby={`group-${id}`}>
    <h2 id={`group-${id}`} className="ixTitle">
      {title}
    </h2>
    <ul className="ixList">
      {items.map((item) => (
        <li key={item.href} className="cpItem">
          <h3 className="cpItemTitle">
            <a href={item.href}>{item.title}</a>
          </h3>
          {item.text === '' ? null : <p className="cpItemText">{item.text}</p>}
        </li>
      ))}
    </ul>
  </section>
);
