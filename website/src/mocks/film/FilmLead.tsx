import './FilmLead.css';
import { FilmDrawerFace } from './FilmDrawerFace';
import { FilmLeadFace } from './FilmLeadFace';
import { FilmTaskFace } from './FilmTaskFace';

export const FilmLead = () => (
  <div className="fmShape fmLeadBox">
    <FilmDrawerFace />
    <FilmTaskFace />
    <FilmLeadFace />
  </div>
);
