import './StarButton.css';
import { BrandMark } from './BrandIcons';
import { SITE } from '../lib/site';
import { trackAttributes } from '../lib/trackAttributes';

const STAR_PATH =
  'M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z';

const CLASS_OF = {
  ghost: 'btn ghost',
  glass: 'btn glass',
  touch: 'btn starButton onlyCoarse',
} as const;

const LABEL_OF = {
  ghost: 'Star on GitHub',
  glass: 'Star on GitHub',
  touch: 'Save on GitHub',
} as const satisfies Record<keyof typeof CLASS_OF, string>;

type Props = {
  readonly location:
    'hero' | 'review' | 'models' | 'local' | 'install' | 'features' | 'nav_sheet' | 'guide';
  readonly variant: keyof typeof CLASS_OF;
};

export const StarButton = ({ location, variant }: Props) => (
  <a
    className={CLASS_OF[variant]}
    href={SITE.repo}
    data-star
    {...trackAttributes({ event: 'star_click', params: { cta_location: location } })}
  >
    <BrandMark brand="github" size={18} />
    {LABEL_OF[variant]}
    <svg className="starIcon" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <path d={STAR_PATH} />
    </svg>
  </a>
);
