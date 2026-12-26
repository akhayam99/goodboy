import './AppCards.css';
import { ArrowIcon } from '../../../components/ArrowIcon';
import { Capture } from '../../../components/Capture';
import { APP_CARDS } from './APP_CARDS';
import { SectionHead } from './SectionHead';

const CARD_PX = 588;

export const AppCards = () => (
  <section className="appCards" id="app" aria-labelledby="app-title">
    <div className="shell appCardsShell">
      <SectionHead
        headingId="app-title"
        title="You follow the work in one window"
        rest="from the first plan to the merge"
      />
      <ul className="appCardsGrid">
        {APP_CARDS.map((card) => (
          <li key={card.id} id={card.id} className="appCard" data-reveal="">
            <Capture capture={card.capture} maxPx={CARD_PX} />
            <div className="appCardText">
              <h3>
                <a href={card.href} data-see-more="">
                  {card.title}
                  <ArrowIcon />
                </a>
              </h3>
              <p>{card.text}</p>
              {card.guide === undefined ? null : (
                <a className="sectionGuide" href={card.guide.href}>
                  {card.guide.label}
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  </section>
);
