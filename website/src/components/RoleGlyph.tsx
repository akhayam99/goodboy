import {
  ArrowRightLeft,
  BookOpen,
  BugPlay,
  CodeXml,
  Eye,
  Feather,
  FlaskConical,
  MapIcon,
  Telescope,
  Wrench,
} from '../mocks/generated/icons';

const GLYPHS = {
  scout: Telescope,
  investigator: BugPlay,
  planner: MapIcon,
  reviewer: Eye,
  implementer: CodeXml,
  tester: FlaskConical,
  ciFixer: Wrench,
  docs: BookOpen,
  scribe: Feather,
  git: ArrowRightLeft,
} as const;

export type RoleGlyphName = keyof typeof GLYPHS;

type Props = {
  readonly name: RoleGlyphName;
};

export const RoleGlyph = ({ name }: Props) => {
  const Glyph = GLYPHS[name];

  return <Glyph size={18} />;
};
