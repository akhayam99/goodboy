import { ADE_GUIDE } from './adeGuide';

export const AdeNames = () => (
  <section className="guideSection" aria-labelledby="ade-names">
    <div className="prose">
      <h2 id="ade-names">{ADE_GUIDE.names.heading}</h2>
      <p>{ADE_GUIDE.names.text}</p>
    </div>
  </section>
);
