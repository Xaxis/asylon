"use client";

import { useEffect, useState } from "react";
import s from "./Path.module.css";

const KEY = "asylon.milestone";

/**
 * The moment a stage is reached: shown once in a browser, the first time the member home opens
 * after the move, then remembered there. A seal draws itself, unless the reader prefers no motion
 * (Path.module.css). Without JavaScript it stays hidden: the journey below says the same.
 */
export function Milestone({ id, title, text }: { id: string; title: string; text: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      if (window.localStorage.getItem(KEY) === id) return;
      window.localStorage.setItem(KEY, id);
    } catch {
      // Storage refused (a private window): show it anyway, once a visit.
    }
    setShow(true);
  }, [id]);
  return (
    <div role="status">
      {show ? (
        <section className={s.milestone} aria-labelledby="milestone" data-milestone={id}>
          <svg className={s.seal} viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="25" />
            <path d="M21 33 l7 7 l15 -16" />
          </svg>
          <div className={s.milestoneText}>
            <p className="label" style={{ margin: 0 }}>
              A milestone
            </p>
            <h2 id="milestone">{title}</h2>
            <p>{text}</p>
            <p>
              <button type="button" className="btn quiet small" onClick={() => setShow(false)}>
                Continue
              </button>
            </p>
          </div>
        </section>
      ) : null}
    </div>
  );
}
