const PLACES = ['Board', 'Tasks', 'Chat', 'Calendar', 'Workspace'];

type Props = {
  readonly tone: 'running' | 'asks' | 'done';
};

export const LiveSidebar = ({ tone }: Props) => (
  <div className="liveSide" aria-hidden="true">
    <p className="liveTeam">
      <span>H</span>
      Harborline
    </p>
    <ul>
      {PLACES.map((place) => (
        <li key={place}>{place}</li>
      ))}
    </ul>
    <p className="liveSideLabel">Sessions</p>
    <ul>
      <li className="liveCurrent" data-tone={tone}>
        Credit every event once
      </li>
      <li>Speed up the payout export</li>
      <li>Fix the rounding drift</li>
      <li>Rotate the signing secret</li>
    </ul>
  </div>
);
