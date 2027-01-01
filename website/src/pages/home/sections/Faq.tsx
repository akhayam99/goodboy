import './Faq.css';
import './SectionHead.css';
import { SITE } from '../../../lib/site';
import { FaqItem } from './FaqItem';
import { HOME_FAQ } from './HOME_FAQ';

export const Faq = () => (
  <section className="faq" id="faq" aria-labelledby="faq-title">
    <div className="shell faqShell">
      <div className="faqHead">
        <h2 id="faq-title" className="sectionTitle" data-reveal="">
          {HOME_FAQ.heading}
        </h2>
        <p className="faqContact" data-reveal="">
          Or ask us at <a href={`mailto:${SITE.contact}`}>{SITE.contact}</a>
        </p>
      </div>
      <div className="faqList">
        {HOME_FAQ.items.map((item) => (
          <FaqItem key={item.question} question={item.question}>
            <p>{item.answer}</p>
            {item.links === undefined ? null : (
              <div className="faqLinks">
                {item.links.map((link) => (
                  <a key={link.href} className="refLink" href={link.href}>
                    {link.label}
                  </a>
                ))}
              </div>
            )}
          </FaqItem>
        ))}
      </div>
    </div>
  </section>
);
