import { ADE_GUIDE } from './adeGuide';
import { GuideLinks } from './GuideLinks';
import { GuideTable } from './GuideTable';

export const AdeCompare = () => (
  <section className="guideSection" aria-labelledby="ade-compare">
    <div className="prose">
      <h2 id="ade-compare">{ADE_GUIDE.compare.heading}</h2>
      <p>{ADE_GUIDE.compare.intro}</p>
      <GuideTable
        labelledBy="ade-compare"
        table={{
          columns: ADE_GUIDE.compare.columns,
          rows: ADE_GUIDE.compare.rows.map((row) => ({
            label: row.label,
            cells: [row.ide, row.terminal, row.ade],
          })),
        }}
      />
      <GuideLinks links={ADE_GUIDE.compare.links} />
    </div>
  </section>
);
