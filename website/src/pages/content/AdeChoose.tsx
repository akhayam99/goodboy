import { ADE_GUIDE } from './adeGuide';

export const AdeChoose = () => (
  <section className="guideSection" aria-labelledby="ade-choose">
    <div className="prose">
      <h2 id="ade-choose">{ADE_GUIDE.choose.heading}</h2>
      <p>{ADE_GUIDE.choose.intro}</p>
      {ADE_GUIDE.choose.items.map((item) => (
        <div key={item.id} className="guideItem">
          <h3 id={item.id}>{item.question}</h3>
          <p>{item.answer}</p>
        </div>
      ))}
    </div>
  </section>
);
