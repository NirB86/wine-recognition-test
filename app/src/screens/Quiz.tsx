// The taste quiz (lib/quiz.ts): one question at a time, then what you'll probably like and grapes to try.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BackIcon } from "../components/Icons";
import { QUESTIONS, quizStars, readQuiz, saveQuiz, styleWords, type Answers } from "../lib/quiz";
import { tr } from "../lib/i18n";

export function Quiz() {
  const nav = useNavigate();
  const [answers, setAnswers] = useState<Answers>(() => readQuiz()?.answers ?? {});
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const q = QUESTIONS[step];
  const picked = answers[q?.id] ?? [];

  const next = (a: Answers) => {
    if (step + 1 < QUESTIONS.length) setStep(step + 1);
    else { saveQuiz(a); setDone(true); }
  };
  const pick = (id: string) => {
    if (q.multi) {
      // "I'm new to wine" stands alone
      const cur = picked.includes(id) ? picked.filter((x) => x !== id) : id === "new" ? ["new"] : [...picked.filter((x) => x !== "new"), id];
      setAnswers({ ...answers, [q.id]: cur });
    } else {
      const a = { ...answers, [q.id]: [id] };
      setAnswers(a);
      next(a);
    }
  };

  if (done) {
    const words = styleWords(answers);
    const grapes = quizStars(answers).slice(0, 4);
    return (
      <div className="screen">
        <div className="pad top stack gap-4">
          <span className="eyebrow">{tr("Your taste")}</span>
          <h1 className="display" style={{ fontSize: 30, lineHeight: 1.1 }}>{tr("Here's where to start")}</h1>
        </div>
        <div className="pad stack" style={{ gap: 18, paddingTop: 14, paddingBottom: 32 }}>
          {words.length > 0 && (
            <div className="pair-read stack gap-4">
              <span className="caps">{tr("You'll probably like")}</span>
              {words.map((w) => <b key={w}>{tr(w)}</b>)}
            </div>
          )}
          <section className="stack gap-8">
            <h2 className="caps" style={{ margin: 0 }}>{tr("Grapes to try")}</h2>
            <div className="list">
              {grapes.map((g) => (
                <Link key={g.grape + g.type} to={`/wines?search=1&q=${encodeURIComponent(g.grape)}`} className="list-row">
                  <div className="grow stack gap-2">
                    <b><bdi>{g.grape}</bdi></b>
                    <span className="tiny muted">{tr(g.type)}</span>
                  </div>
                  <span aria-hidden="true">›</span>
                </Link>
              ))}
            </div>
          </section>
          <p className="small" style={{ margin: 0 }}>{tr("From now on, wine pages and wine lists show how well each wine fits you. Your own ratings soon count more than this quiz.")}</p>
          <div className="row gap-8">
            <Link to="/" className="btn primary" style={{ flex: 1 }}>{tr("Done")}</Link>
            <button className="btn" style={{ flex: 1 }} onClick={() => { setStep(0); setDone(false); }}>{tr("Change answers")}</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <div className="pad top row gap-10" style={{ justifyContent: "space-between" }}>
        <div className="stack gap-4">
          <span className="eyebrow">{tr("Taste quiz · {n} of {of}", { n: step + 1, of: QUESTIONS.length })}</span>
          <h1 className="display" style={{ fontSize: 28, lineHeight: 1.15 }}>{tr(q.title)}</h1>
          {q.hint && <span className="small muted">{tr(q.hint)}</span>}
        </div>
        <button onClick={() => (step ? setStep(step - 1) : history.length > 1 ? nav(-1) : nav("/"))} className="icon-btn" aria-label={tr("Back")}><BackIcon /></button>
      </div>
      <div className="quiz-dots" aria-hidden="true">{QUESTIONS.map((x, i) => <i key={x.id} className={i <= step ? "on" : ""} />)}</div>
      <div className="pad stack gap-10" style={{ paddingTop: 16, paddingBottom: 32 }}>
        {q.choices.map((c) => (
          <button key={c.id} className={`quiz-choice ${picked.includes(c.id) ? "on" : ""}`} aria-pressed={picked.includes(c.id)} onClick={() => pick(c.id)}>
            {tr(c.label)}
          </button>
        ))}
        {q.multi && <button className="btn primary" disabled={!picked.length} onClick={() => next(answers)}>{tr("See my taste")}</button>}
        {step === 0 && <span className="tiny muted">{tr("Five quick questions about everyday tastes. No wine knowledge needed.")}</span>}
      </div>
    </div>
  );
}
