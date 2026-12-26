import './Roles.css';
import { RoleGlyph } from '../../../components/RoleGlyph';
import { TEAM_ROLES } from './TEAM_ROLES';

export const Roles = () => (
  <div className="shell rolesShell">
    <h3 className="rolesTitle">The Lead picks from ten agents, and each has one job</h3>
    <ul className="roles">
      {TEAM_ROLES.map((role) => (
        <li key={role.name} className="role" data-reveal="">
          <span className="roleIcon">
            <RoleGlyph name={role.glyph} />
          </span>
          <div className="roleText">
            <b>{role.name}</b>
            <span>{role.job}</span>
            <span className="roleChange">{role.change}</span>
          </div>
        </li>
      ))}
    </ul>
  </div>
);
