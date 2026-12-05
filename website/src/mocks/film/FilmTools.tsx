import './FilmTools.css';
import { FILM_AGENTS } from './FILM_AGENTS';
import { FILM_TOOLS } from './FILM_TOOLS';
import { FilmLogo } from './FilmLogo';
import { FilmOrbit } from './FilmOrbit';
import { FilmRingLine } from './FilmRingLine';

const TOOL_STEP = 360 / FILM_TOOLS.length;
const AGENT_STEP = 360 / FILM_AGENTS.length;
const TOOL_START = -90;
const AGENT_START = -90 + AGENT_STEP / 2;

export const FilmTools = () => (
  <div className="fmTools">
    <p className="fmToolsNote">More tools and agents are on the way</p>
    <div className="fmWell" />
    <div className="fmRing" data-ring="tool">
      <FilmRingLine
        layout="wide"
        radius={270}
        count={FILM_TOOLS.length}
        start={TOOL_START}
        gap={40}
      />
      <FilmRingLine
        layout="tall"
        radius={150}
        count={FILM_TOOLS.length}
        start={TOOL_START}
        gap={27}
      />
      {FILM_TOOLS.map((tool, index) => (
        <FilmOrbit key={tool.brand} tool={tool} angle={TOOL_START + index * TOOL_STEP} />
      ))}
    </div>
    <div className="fmRing" data-ring="agent">
      <FilmRingLine
        layout="wide"
        radius={160}
        count={FILM_AGENTS.length}
        start={AGENT_START}
        gap={36}
      />
      <FilmRingLine
        layout="tall"
        radius={94}
        count={FILM_AGENTS.length}
        start={AGENT_START}
        gap={24}
      />
      {FILM_AGENTS.map((tool, index) => (
        <FilmOrbit key={tool.brand} tool={tool} angle={AGENT_START + index * AGENT_STEP} />
      ))}
    </div>
    <FilmLogo className="fmHub" size={56} />
  </div>
);
