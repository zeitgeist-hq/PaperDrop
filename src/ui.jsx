import { useEffect, useState } from "react";
import look from "./assets/rac-look.webp";
import down from "./assets/rac-down.webp";
import wow from "./assets/rac-wow.webp";

const S = (p) => ({ width: p.size || 22, height: p.size || 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true });
export const Icon = {
  drop: (p) => <svg {...S(p)} fill="currentColor" stroke="none"><path d="M12 1.8c.5 0 .8.2 1 .6l5.3 9.4a7.3 7.3 0 1 1-12.6 0L11 2.4c.2-.4.5-.6 1-.6Z" /></svg>,
  sun: (p) => <svg {...S(p)}><circle cx="12" cy="12" r="4.2" fill="currentColor" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4" /></svg>,
  moon: (p) => <svg {...S(p)} fill="currentColor" stroke="none"><path d="M20.4 14.6A8.8 8.8 0 0 1 9.4 3.6a.6.6 0 0 0-.8-.7 9.6 9.6 0 1 0 12.5 12.5.6.6 0 0 0-.7-.8Z" /></svg>,
  instagram: (p) => <svg {...S(p)} strokeWidth={2}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".7" fill="currentColor" /></svg>,
  prev: (p) => <svg {...S(p)}><path d="m15 5-7 7 7 7" /></svg>,
  next: (p) => <svg {...S(p)}><path d="m9 5 7 7-7 7" /></svg>,
  play: (p) => <svg {...S(p)} fill="currentColor"><path d="M8 5.2v13.6L18.6 12 8 5.2Z" /></svg>,
  video: (p) => <svg {...S(p)} strokeWidth={2}><rect x="6" y="2.5" width="12" height="19" rx="3" /><path d="M10.4 9v6l4.6-3-4.6-3Z" fill="currentColor" /></svg>,
  carousel: (p) => <svg {...S(p)} strokeWidth={2}><rect x="3" y="4" width="12" height="16" rx="2.6" /><path d="M18.2 6v12M21.4 8v8" /></svg>,
  slide: (p) => <svg {...S(p)} strokeWidth={2}><rect x="2.5" y="4.5" width="19" height="12.5" rx="2.6" /><path d="M12 17v3M8.5 20.5h7" /></svg>,
};

const FACES = { look, down, wow };
export function Raccoon({ mood = "look" }) {
  return (
    <div className="peek" aria-hidden="true">
      {Object.entries(FACES).map(([k, src]) => <img key={k} src={src} alt="" className={k === mood ? "on" : ""} decoding="async" />)}
    </div>
  );
}

function initialTheme() {
  return document.documentElement.dataset.theme === "night" ? "night" : "day";
}
export function ThemeSwitch() {
  const [theme, setTheme] = useState(initialTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "night" ? "#140f2e" : "#ffffff");
  }, [theme]);
  const flip = () => setTheme(t => {
    const n = t === "night" ? "day" : "night";
    try { localStorage.setItem("pd-theme", n); } catch { /* private mode: the choice lasts for this visit */ }
    return n;
  });
  const night = theme === "night";
  return (
    <button type="button" role="switch" aria-checked={night} aria-label="Night mode" title={night ? "Switch to day" : "Switch to night"} className="sky" onClick={flip}>
      <i>{night ? <Icon.moon size={16} /> : <Icon.sun size={17} />}</i>
    </button>
  );
}

export function Fold({ title, note, tone, open, children }) {
  return (
    <details className="fold" open={open}>
      <summary>{title}{note && <small className={tone || ""}>{note}</small>}</summary>
      <div className="fold-in">{children}</div>
    </details>
  );
}

export function useCopy() {
  const [copied, setCopied] = useState("");
  const copy = (text, what) => navigator.clipboard?.writeText(text).then(() => { setCopied(what); setTimeout(() => setCopied(""), 2200); }).catch(() => {});
  return [copied, copy];
}

export function CaptionFold({ text }) {
  const [copied, copy] = useCopy();
  if (!text) return null;
  return (
    <Fold title="Caption">
      <p className="pre">{text}</p>
      <button type="button" className="text-btn" onClick={() => copy(text, "c")}>{copied ? "Copied" : "Copy caption"}</button>
    </Fold>
  );
}

export function FactFold({ check }) {
  if (!check) return null;
  const bad = check.unverified.length, lost = check.facts.filter(f => f.status === "missing").length;
  const note = bad ? `${bad} to check` : lost ? `${lost} to check` : check.totalNumbers || check.facts.length ? "Matches the abstract" : "No numbers used";
  return (
    <Fold title="Fact check" note={note} tone={bad || lost ? "warn" : "good"}>
      {bad > 0 && <p className="note" style={{ marginTop: 0 }}>Not found in the abstract: {check.unverified.join(", ")}. Check before you post.</p>}
      {check.facts.length === 0 && <p className="hint" style={{ marginTop: 0 }}>No source quotes came back for this one.</p>}
      {check.facts.map((f, i) => (
        <div className="fact" key={i}>
          {f.claim}
          {f.status === "missing" ? <q style={{ color: "var(--warn)" }}>We couldn't match this to the abstract.</q> : <q>{f.quote}</q>}
        </div>
      ))}
    </Fold>
  );
}

export function useWidth() {
  const [w, setW] = useState(() => window.innerWidth);
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return w;
}

export function saveFile(file) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 8000);
}
