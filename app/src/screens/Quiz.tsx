// The taste quiz (lib/quiz.ts): one question at a time, then what you'll probably like and grapes to try.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BackIcon } from "../components/Icons";
import { QUESTIONS, quizStars, readQuiz, saveQuiz, styleWords, type Answers } from "../lib/quiz";
import { useEffect } from "react";
import { search } from "../lib/searchClient";
import type { WineEntry } from "../lib/matcher";
import { ensureVintage, ensureWine } from "../lib/db";
import { useCollection } from "./Collection";
import { useRealRated } from "../components/Fit";
import { CameraIcon } from "../components/Icons";
import { grapeName, tr } from "../lib/i18n";

export function Quiz() {
  const nav = useNavigate();
  const [answers, setAnswers] = useState<Answers>(() => readQuiz()?.answers ?? {});
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(() => !!readQuiz());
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

  if (done) return <QuizResult answers={answers} onChange={() => { setStep(0); setDone(false); }} />;

  return (
    <div className="screen">
      <div className="pad top screen-head">
        <button onClick={() => (step ? setStep(step - 1) : history.length > 1 ? nav(-1) : nav("/"))} className="icon-btn" aria-label={tr("Back")}><BackIcon /></button>
        <div className="stack gap-4">
          <span className="eyebrow">{tr("Taste quiz · {n} of {of}", { n: step + 1, of: QUESTIONS.length })}</span>
          <h1 className="display" style={{ fontSize: 28, lineHeight: 1.15 }}>{tr(q.title)}</h1>
          {q.hint && <span className="small muted">{tr(q.hint)}</span>}
        </div>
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

/** After the quiz: what you'll like, three real wines to start with, and the steps that make it yours. */
function QuizResult({ answers, onChange }: { answers: Answers; onChange: () => void }) {
  const words = styleWords(answers);
  const grapes = quizStars(answers).slice(0, 3);
  const items = useCollection();
  const rated = useRealRated()?.length ?? 0;
  const [picks, setPicks] = useState<{ grape: string; type: string; w: WineEntry | null }[] | null>(null);
  useEffect(() => {
    let alive = true;
    const have = new Set((items ?? []).map((i) => i.w.key));
    Promise.all(grapes.map((g) => search.criteria({ grape: g.grape, type: g.type }).catch(() => null))).then((rs) => {
      const used = new Set<string>(); // one wine each, never the same wine twice
      const p = grapes.map((g, i) => {
        const pool = rs[i]?.results ?? [];
        const w = pool.find((e) => !have.has(e.key) && !used.has(e.key)) ?? pool.find((e) => !used.has(e.key)) ?? null;
        if (w) used.add(w.key);
        return { grape: g.grape, type: g.type, w };
      });
      if (alive) setPicks(p);
    });
    return () => { alive = false; };
  }, [answers, items === undefined]); // eslint-disable-line react-hooks/exhaustive-deps
  const wanted = new Set((items ?? []).filter((i) => i.want).map((i) => i.w.key));
  const anyWant = wanted.size > 0;
  const steps = [
    { done: anyWant, text: tr("Save a wine to try") },
    { done: rated >= 1, text: tr("Taste one and tap the stars") },
    { done: rated >= 3, text: tr("Rate 3 wines: your own taste takes over from the quiz ({n} of 3)", { n: Math.min(rated, 3) }) },
  ];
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
          <h2 className="caps" style={{ margin: 0 }}>{tr("Three wines to start with")}</h2>
          <div className="list">
            {(picks ?? grapes.map((g) => ({ grape: g.grape, type: g.type, w: null }))).map((p) => (
              <div key={p.grape + p.type} className="list-row" style={{ alignItems: "center" }}>
                {p.w ? (
                  <Link to={`/wine/${encodeURIComponent(p.w.key)}`} className="grow stack gap-2" style={{ color: "var(--text)", textDecoration: "none" }}>
                    <b><bdi>{p.w.winery}</bdi></b>
                    <span><bdi>{p.w.name}</bdi></span>
                    <span className="tiny muted"><bdi>{grapeName(p.grape)}</bdi> · {tr(p.type)}</span>
                  </Link>
                ) : (
                  <span className="grow stack gap-2"><b><bdi>{grapeName(p.grape)}</bdi></b><span className="tiny muted">{tr(p.type)}</span></span>
                )}
                {p.w && (wanted.has(p.w.key)
                  ? <span className="small gold" style={{ fontWeight: 600 }}>{tr("Saved ✓")}</span>
                  : <button className="btn" style={{ height: 40 }} onClick={async () => { await ensureWine(p.w!); await ensureVintage(p.w!.key, 0, { want: true }); }}>{tr("+ Want to try")}</button>)}
              </div>
            ))}
          </div>
          <span className="tiny muted">{tr("Any {grape} will do: these are just well known and easy to find.", { grape: grapeName(grapes[0]?.grape ?? "") })}{" "}
            <Link to={`/find?grape=${encodeURIComponent(grapes[0]?.grape ?? "")}&type=${encodeURIComponent(grapes[0]?.type ?? "")}&show=1`}>{tr("More like these")}</Link></span>
        </section>
        <section className="stack gap-8">
          <h2 className="caps" style={{ margin: 0 }}>{tr("What's next")}</h2>
          <ol className="quiz-steps">
            {steps.map((x, i) => <li key={i} className={x.done ? "done" : ""}><span aria-hidden="true">{x.done ? "✓" : i + 1}</span>{x.text}</li>)}
          </ol>
          <Link to="/capture" className="btn primary"><CameraIcon s={18} /> {tr("Scan a bottle")}</Link>
        </section>
        <div className="row gap-8">
          <Link to="/" className="btn" style={{ flex: 1 }}>{tr("Done")}</Link>
          <button className="btn" style={{ flex: 1 }} onClick={onChange}>{tr("Change answers")}</button>
        </div>
      </div>
    </div>
  );
}
