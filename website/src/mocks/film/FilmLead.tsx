import './FilmLead.css';
import { FilmDrawerFace } from './FilmDrawerFace';
import { FilmLeadFace } from './FilmLeadFace';

export const FilmLead = () => (
  <div className="fmShape fmLeadBox">
    <FilmDrawerFace />
    <FilmLeadFace />
  </div>
);
