import { ADE_GUIDE } from './adeGuide';
import { GuideLinks } from './GuideLinks';

export const AdeCompare = () => (
  <section className="guideSection" aria-labelledby="ade-compare">
    <div className="prose adeCompare">
      <h2 id="ade-compare">{ADE_GUIDE.compare.heading}</h2>
      <p>{ADE_GUIDE.compare.intro}</p>
      <table aria-labelledby="ade-compare">
        <thead>
          <tr>
            <td />
            {ADE_GUIDE.compare.columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ADE_GUIDE.compare.rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td data-label={ADE_GUIDE.compare.columns[0]}>{row.ide}</td>
              <td data-label={ADE_GUIDE.compare.columns[1]}>{row.terminal}</td>
              <td data-label={ADE_GUIDE.compare.columns[2]}>{row.ade}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <GuideLinks links={ADE_GUIDE.compare.links} />
    </div>
  </section>
);
