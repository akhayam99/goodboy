import './More.css';
import './SectionHead.css';
import { ArrowIcon } from '../../../components/ArrowIcon';
import { MORE_ITEMS } from './MORE_ITEMS';

export const More = () => (
  <section className="more" aria-labelledby="more-title">
    <div className="shell moreShell">
      <h2 id="more-title" className="sectionTitle" data-reveal="">
        And much more, already in the app
      </h2>
      <ul className="moreGrid">
        {MORE_ITEMS.map((item) => (
          <li key={item.title} data-reveal="">
            <a className="moreLink" href={item.href}>
              <span className="moreTitle">
                {item.title}
                <ArrowIcon />
              </span>
              {item.text}
            </a>
          </li>
        ))}
      </ul>
    </div>
  </section>
);
