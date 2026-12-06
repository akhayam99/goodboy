import './Film.css';
import { FILM_BEATS } from '../../../mocks/film/FILM_BEATS';
import { FILM_CHAPTERS } from '../../../mocks/film/FILM_CHAPTERS';
import { FILM_CURVE } from '../../../mocks/film/FILM_CURVE';
import { FILM_FRAME_VARS } from '../../../mocks/film/FILM_FRAME_VARS';
import { FILM_HOLDS } from '../../../mocks/film/FILM_HOLDS';
import { FILM_OPENER } from '../../../mocks/film/FILM_OPENER';
import { FILM_TOTAL_UNITS } from '../../../mocks/film/FILM_TOTAL_UNITS';
import { FilmCanvas } from '../../../mocks/film/FilmCanvas';
import type { FilmPoint } from '../../../mocks/film/FilmPoint';
import { FilmStill } from '../../../mocks/film/FilmStill';
import { FilmTitles } from '../../../mocks/film/FilmTitles';
import { useScrollFilm } from '../../../mocks/useScrollFilm';

const FILM_QUERY = '(prefers-reduced-motion: no-preference)';
const TOUCH_QUERY = '(hover: none) and (pointer: coarse)';
const TOUCH_TEXT_PX = 13;
const READABLE_FIT = 0.5;
const TOUCH_READABLE_FIT = 0.7;
const HOLDS = FILM_HOLDS.map((hold) => hold / FILM_TOTAL_UNITS);
const MARKS = FILM_CHAPTERS.map((chapter) => {
  const enter = FILM_BEATS[chapter.enter]?.[0] ?? 0;
  return HOLDS.find((hold) => hold > enter) ?? enter;
});
const SCROLL_UNITS = FILM_CURVE.at(-1)?.[0] ?? FILM_TOTAL_UNITS;
const CURVE = FILM_CURVE.map(([scroll, unit]): FilmPoint => [
  scroll / SCROLL_UNITS,
  unit / FILM_TOTAL_UNITS,
]);
const UNIT_HEIGHT = 0.17;
const ENTRY = 0.8;
const TRAVEL = SCROLL_UNITS * UNIT_HEIGHT - ENTRY;

export const Film = () => {
  const { filmRef, trackRef, stageRef } = useScrollFilm({
    beats: FILM_BEATS,
    marks: MARKS,
    curve: CURVE,
    travel: TRAVEL,
    query: FILM_QUERY,
    textFloor: TOUCH_TEXT_PX,
    floorQuery: TOUCH_QUERY,
    readableFit: READABLE_FIT,
    touchReadableFit: TOUCH_READABLE_FIT,
  });

  return (
    <section
      ref={filmRef}
      className="film"
      id="how-it-works"
      aria-labelledby="film-title"
      data-scroll-film=""
    >
      <div className="shell">
        <h2 id="film-title" className="filmIntro">
          {FILM_OPENER.join(' ')}
        </h2>
        <div ref={trackRef} className="filmTrack">
          <div
            ref={stageRef}
            className="filmStage"
            style={FILM_FRAME_VARS}
            data-scroll-film-stage=""
          >
            <FilmTitles />
            <div className="filmScreen" aria-hidden="true">
              <FilmCanvas />
            </div>
          </div>
          <div className="filmChapters">
            {FILM_CHAPTERS.map((chapter) => (
              <section
                key={chapter.id}
                id={chapter.id}
                className="filmChapter"
                aria-labelledby={`${chapter.id}-title`}
                data-film-chapter=""
              >
                <div className="filmChapterText">
                  <h3 id={`${chapter.id}-title`} className="filmChapterTitle">
                    {chapter.heading}
                  </h3>
                  <p className="filmChapterLead">{chapter.lead}</p>
                </div>
                <div className="filmStill">
                  <FilmStill id={chapter.id} />
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
