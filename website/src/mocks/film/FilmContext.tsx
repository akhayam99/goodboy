export const FilmContext = () => (
  <div className="fmStore">
    <svg className="fmDb" viewBox="0 0 90 100" aria-hidden="true">
      <path className="fmDbBody" d="M3 16V84C3 92 22 97 45 97S87 92 87 84V16" />
      <path className="fmDbBand" d="M3 39C3 47 22 52 45 52S87 47 87 39" />
      <path className="fmDbBand" d="M3 62C3 70 22 75 45 75S87 70 87 62" />
      <ellipse className="fmDbTop" cx="45" cy="16" rx="42" ry="13" />
    </svg>
    <span className="fmStoreName">Shared context</span>
  </div>
);
