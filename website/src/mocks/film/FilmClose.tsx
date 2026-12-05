import './FilmClose.css';
import { FILM_CLOSE } from './FILM_CLOSE';
import type { FilmVars } from './FilmVars';

export const FilmClose = () => (
  <div className="fmClose">
    {FILM_CLOSE.map((line, index) => {
      const [d1, d2] = [1, 2].map((step) =>
        index + step < FILM_CLOSE.length ? `var(--close${index + step})` : '0',
      );
      const style: FilmVars = { '--in': `var(--close${index})`, '--d1': d1, '--d2': d2 };
      return (
        <p key={line} className="fmCloseLine" style={style}>
          {line.replaceAll('-', '‑')}
        </p>
      );
    })}
  </div>
);
