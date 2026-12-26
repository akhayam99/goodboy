import { Scene } from './Scene';
import { stepStyle } from './stepStyle';

const LANES = [
  {
    name: 'Open',
    cards: [
      { title: 'Rotate a secret', note: 'payments-api', tone: 'none' },
      { title: 'Limit the API', note: 'payments-api', tone: 'none' },
    ],
  },
  {
    name: 'Running',
    cards: [
      { title: 'Fix the rounding', note: 'Asks you', tone: 'asks' },
      { title: 'Speed up exports', note: '2 agents work', tone: 'runs' },
    ],
  },
  {
    name: 'In review',
    cards: [{ title: 'Credit once', note: '#318 can merge', tone: 'done' }],
  },
  {
    name: 'Done',
    cards: [{ title: 'Retire a route', note: '#205 merged', tone: 'none' }],
  },
] as const;

export const BoardScene = () => (
  <Scene
    className="boardScene"
    label="The board with tasks in four stages. One running task waits for an answer, and one in review is ready to merge"
  >
    <div className="boardLanes">
      {LANES.map((lane, index) => (
        <div key={lane.name} className="boardLane" data-step="" style={stepStyle({ n: index })}>
          <p className="boardName">
            {lane.name} <span>{lane.cards.length}</span>
          </p>
          {lane.cards.map((card) => (
            <div key={card.title} className="boardCard">
              <p>{card.title}</p>
              <p className="boardNote" data-tone={card.tone}>
                {card.note}
              </p>
            </div>
          ))}
        </div>
      ))}
    </div>
  </Scene>
);
