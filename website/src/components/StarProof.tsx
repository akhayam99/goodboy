import './StarProof.css';
import repoStars from '../data/repoStars.json';
import { SITE } from '../lib/site';

const STEP = 10;

export const StarProof = () => (
  <p className="starProof">
    <a href={SITE.repo}>{`${Math.floor(repoStars.stars / STEP) * STEP}+ stars on GitHub`}</a>
    <span>Open source (MIT)</span>
  </p>
);
