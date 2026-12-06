import { Calendar, Compass, ListChecks, MessageSquare, SquareKanban } from '../generated/icons';

const ITEMS = [
  { name: 'Home', Icon: Compass, isActive: false },
  { name: 'Board', Icon: SquareKanban, isActive: false },
  { name: 'Tasks', Icon: ListChecks, isActive: true },
  { name: 'Chat', Icon: MessageSquare, isActive: false },
  { name: 'Calendar', Icon: Calendar, isActive: false },
];

export const FilmRail = () => (
  <nav className="fmRail">
    <span className="fmRailSpace">H</span>
    {ITEMS.map(({ name, Icon, isActive }) => (
      <span key={name} className="fmRailItem" data-active={isActive ? '' : undefined}>
        <span className="fmRailIcon">
          <Icon size={17} />
        </span>
        <span className="fmRailName">{name}</span>
      </span>
    ))}
  </nav>
);
