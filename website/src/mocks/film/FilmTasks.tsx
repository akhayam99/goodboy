import './FilmTasks.css';
import { BrandMark } from '../../components/BrandIcons';
import { Contrast, Search } from '../generated/icons';
import { FILM_TASKS } from './FILM_TASKS';
import { FilmRail } from './FilmRail';

export const FilmTasks = () => (
  <div className="fmApp">
    <FilmRail />
    <div className="fmAppMain">
      <div className="fmTasksHead">
        <span className="fmTasksTitle">Tasks</span>
        <span className="fmCount">7 open</span>
      </div>
      <div className="fmTasksTools">
        <span className="fmSeg">
          <span>For you</span>
          <span data-active="">All</span>
        </span>
        <span className="fmSearch">
          <Search size={14} />
          Search or paste a link
        </span>
      </div>
      {FILM_TASKS.map((group) => (
        <section key={group.name} className="fmTaskGroup">
          <p className="fmGroupName">
            {group.name}
            <span>{group.count}</span>
          </p>
          <ul className="fmTaskList">
            {group.tasks.map((task) => (
              <li
                key={task.title}
                className="fmTaskRow"
                data-picked={task.isPicked ? '' : undefined}
              >
                <span className="fmTaskMark" data-brand={task.source}>
                  <BrandMark brand={task.source} size={15} />
                </span>
                <span className="fmTaskRef">{task.ref}</span>
                <span className="fmTaskTitle">{task.title}</span>
                {group.name === 'In progress' ? (
                  <Contrast size={13} className="fmTaskState" />
                ) : (
                  <span className="fmTaskState" />
                )}
                <span className="fmTaskAge">{task.age}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  </div>
);
