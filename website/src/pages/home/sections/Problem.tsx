import './Problem.css';

export const Problem = () => (
  <section className="problem" id="why" aria-labelledby="why-title">
    <div className="shell problemShell">
      <h2 id="why-title" className="sectionTitle" data-reveal="">
        Stop <span className="problemWord">re-explaining</span> yourself to every agent
      </h2>
      <div className="problemPair">
        <p className="problemBefore" data-reveal="">
          You explain the task to one coding agent. Then you explain it again to the next one, and
          again when the first reaches its limit.
        </p>
        <p className="problemAfter" data-reveal="">
          Goodboy keeps the goal, the decisions and the progress with the task, so every agent
          starts where the last one stopped.
        </p>
      </div>
    </div>
  </section>
);
