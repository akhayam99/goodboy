import './FilmCanvas.css';
import { FILM_GRAPH } from './FILM_GRAPH';
import { FilmCleanup } from './FilmCleanup';
import { FilmClose } from './FilmClose';
import { FilmContext } from './FilmContext';
import { FilmCursor } from './FilmCursor';
import { FilmLead } from './FilmLead';
import { FilmHulls } from './FilmHulls';
import { FilmLinks } from './FilmLinks';
import { FilmNode } from './FilmNode';
import { FilmPrs } from './FilmPrs';
import { FilmRepos } from './FilmRepos';
import { FilmSpawn } from './FilmSpawn';
import { FilmTasks } from './FilmTasks';
import { FilmTools } from './FilmTools';

export const FilmCanvas = () => (
  <div className="fmBox" data-film-fit="">
    <div className="fmCanvas">
      <FilmTools />
      <FilmTasks />
      <FilmCleanup />
      <div className="fmZoom">
        <FilmRepos />
        <FilmPrs />
        <div className="fmBlur">
          <FilmHulls layout="wide" />
          <FilmHulls layout="tall" />
          <FilmLinks layout="wide" />
          <FilmLinks layout="tall" />
        </div>
        {FILM_GRAPH.map((node) => (
          <FilmNode key={node.id} node={node} />
        ))}
        <FilmLead />
        <FilmContext />
        <FilmSpawn />
      </div>
      <FilmClose />
      <FilmCursor />
    </div>
  </div>
);
