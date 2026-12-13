import './ReadMore.css';
import { ArrowIcon } from './ArrowIcon';

type Props = {
  readonly href: string;
  readonly about: string;
};

export const ReadMore = ({ href, about }: Props) => (
  <a className="readMore" href={href} data-see-more="" data-reveal="">
    Read more
    <span className="readMoreAbout"> about {about}</span>
    <ArrowIcon />
  </a>
);
