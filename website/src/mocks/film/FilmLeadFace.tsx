import { BrandMark } from '../../components/BrandIcons';
import { Network } from '../generated/icons';
import { FilmTag } from './FilmTag';

export const FilmLeadFace = () => (
  <div className="fmLeadFace">
    <span className="fmLeadTile">
      <Network size={18} />
    </span>
    <span className="fmLeadText">
      <span className="fmLeadName">Lead</span>
      <FilmTag model={{ provider: 'anthropic', name: 'Opus 5.5' }} effort="high" />
    </span>
    <span className="fmLeadTask" data-brand="linear">
      <BrandMark brand="linear" size={12} />
      HBL-412
    </span>
  </div>
);
