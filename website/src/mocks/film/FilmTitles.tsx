import { Fragment } from 'react';
import { FILM_CHAPTERS } from './FILM_CHAPTERS';
import { FILM_OPENER } from './FILM_OPENER';
import type { FilmVars } from './FilmVars';

export const FilmTitles = () => (
  <div className="fmTitles" data-film-titles="" aria-hidden="true">
    <p className="fmOpener">
      {FILM_OPENER.map((word, index) => {
        const style: FilmVars = { '--in': `var(--word${index})` };
        return (
          <Fragment key={word}>
            <span className="fmWord" style={style}>
              {word}
            </span>
            {index < FILM_OPENER.length - 1 ? ' ' : null}
          </Fragment>
        );
      })}
    </p>
    {FILM_CHAPTERS.map((chapter) => {
      const style: FilmVars = {
        '--in': `var(--${chapter.enter})`,
        '--out': `var(--${chapter.leave})`,
      };
      return (
        <h3 key={chapter.id} className="fmTitle" style={style}>
          {chapter.heading}
        </h3>
      );
    })}
  </div>
);
