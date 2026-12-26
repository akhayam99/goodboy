import './Faq.css';
import './SectionHead.css';
import { SITE } from '../../../lib/site';
import { HOME_FAQ } from './HOME_FAQ';

export const Faq = () => (
  <section className="sec faq" id="faq" aria-labelledby="faq-title">
    <div className="shell faqShell">
      <div className="faqHead">
        <h2 id="faq-title" className="sectionTitle" data-reveal="">
          {HOME_FAQ.heading}
        </h2>
        <p className="faqContact" data-reveal="">
          Or ask us at <a href={`mailto:${SITE.controller.email}`}>{SITE.controller.email}</a>
        </p>
      </div>
      <div className="faqList">
        {HOME_FAQ.items.map((item) => (
          <details key={item.question} className="faqItem">
            <summary>
              <h3>{item.question}</h3>
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M8 3v10M3 8h10" />
              </svg>
            </summary>
            <div className="faqAnswer">
              <p>{item.answer}</p>
              {item.link === undefined ? null : (
                <a className="refLink" href={item.link.href}>
                  {item.link.label}
                </a>
              )}
            </div>
          </details>
        ))}
      </div>
    </div>
  </section>
);
