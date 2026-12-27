import { useEffect, useMemo, useRef, useState } from "react";
import { Fit, isPhoto } from "./Card.jsx";
import { renderCards, canShareFiles, slug } from "./exportImages.js";
import { FactFold, Fold, saveFile, useCopy, useWidth } from "./ui.jsx";

// Three Minute Thesis: one static 16:9 slide (no animation, per 3MT rules)
// plus a spoken script timed to fit inside three minutes.
export const SLIDE_W = 1920;
export const SLIDE_H = 1080;
const WPM = 140; // a relaxed, clear speaking pace
const FONT = "'Inter','SF Pro Display',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";

export function SlideView({ slide, image, presenter }) {
  const hasStat = !!(slide.bigStat && slide.bigStat.trim());
  const who = [presenter?.name, presenter?.school].filter(Boolean).join(" · ");
  return (
    <div style={{ width: SLIDE_W, height: SLIDE_H, background: "linear-gradient(135deg,#1e1b4b 0%,#4c1d95 55%,#9d174d 100%)", color: "#fff", fontFamily: FONT, display: "flex", padding: 110, boxSizing: "border-box", gap: 90, overflow: "hidden" }}>
      <div style={{ flex: "0 0 980px", display: "flex", flexDirection: "column" }}>
        <Fit text={slide.title} max={112} min={40} height={hasStat ? 300 : 440} color="#fff" lh={1.08} style={{ flexShrink: 0 }} />
        <div style={{ height: 30, flexShrink: 0 }} />
        {hasStat && (
          <div style={{ display: "flex", flexDirection: "column", flexShrink: 0 }}>
            <Fit text={slide.bigStat} max={210} min={60} height={220} color="#fbbf24" lh={1} style={{ flexShrink: 0 }} />
            <Fit text={slide.statLabel} max={44} min={20} height={58} weight={700} color="rgba(255,255,255,0.8)" style={{ flexShrink: 0 }} />
          </div>
        )}
        <div style={{ flex: 1 }} />
        <div style={{ borderLeft: "10px solid #fbbf24", paddingLeft: 36, flexShrink: 0 }}>
          <Fit text={slide.takeaway} max={50} min={22} height={130} weight={700} color="#fff" lh={1.25} style={{ justifyContent: "center" }} />
        </div>
        {who && <div style={{ marginTop: 30, flexShrink: 0, fontSize: 30, fontWeight: 600, color: "rgba(255,255,255,0.65)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{who}</div>}
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", minWidth: 0 }}>
        {image ? (
          <>
            <div style={{ height: 720, borderRadius: 44, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
              <img src={image.dataUrl || image.url} crossOrigin="anonymous" alt={image.topic || ""} style={isPhoto(image) ? { width: "100%", height: "100%", objectFit: "cover" } : { maxWidth: "92%", maxHeight: "92%", objectFit: "contain" }} />
            </div>
            <div style={{ marginTop: 16, fontSize: 20, color: "rgba(255,255,255,0.55)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              Image: {image.credit} · {image.license} · Wikimedia Commons
            </div>
          </>
        ) : (
          <div style={{ fontSize: 420, lineHeight: 1, textAlign: "center" }}>{slide.emoji || "🔬"}</div>
        )}
      </div>
    </div>
  );
}

function words(t = "") { return (t.trim().match(/\S+/g) || []).length; }
function mmss(sec) { const s = Math.round(sec); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }

export default function ThreeMTView({ talk, image, paper, check, onError }) {
  const vw = useWidth();
  const width = Math.min(580, vw - 40);
  const scale = width / SLIDE_W;
  const [slide, setSlide] = useState(talk.slide);
  const [presenter, setPresenter] = useState({ name: "", school: "" });
  const [busy, setBusy] = useState("");
  const [copied, copy] = useCopy();
  const exportRef = useRef(null);
  useEffect(() => { setSlide(talk.slide); }, [talk]);

  const total = useMemo(() => talk.script.reduce((n, p) => n + words(p.text), 0), [talk]);
  const seconds = (total / WPM) * 60;
  const scriptText = talk.script.map(p => `${p.part}\n${p.text}`).join("\n\n");
  const name = slug(paper?.title || slide.title);
  const edit = k => e => setSlide(s => ({ ...s, [k]: e.target.value }));
  const who = k => e => setPresenter(p => ({ ...p, [k]: e.target.value }));

  async function slideFile() {
    const [file] = await renderCards([exportRef.current], `${name}-3mt-slide`, { width: SLIDE_W, height: SLIDE_H });
    return file;
  }
  async function savePng() {
    setBusy("png"); onError("");
    try {
      const file = await slideFile();
      if (canShareFiles([file])) {
        try { await navigator.share({ files: [file] }); return; } catch (e) { if (e?.name === "AbortError") return; }
      }
      saveFile(file);
    } catch { onError("The slide image didn't finish. Try again."); }
    finally { setBusy(""); }
  }
  async function savePptx() {
    setBusy("pptx"); onError("");
    try {
      const file = await slideFile();
      const dataUrl = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
      const { default: PptxGenJS } = await import("pptxgenjs");
      const pptx = new PptxGenJS();
      pptx.layout = "LAYOUT_WIDE"; // 13.33 x 7.5 in, 16:9
      pptx.title = slide.title;
      const s = pptx.addSlide();
      s.addImage({ data: dataUrl, x: 0, y: 0, w: 13.333, h: 7.5 });
      s.addNotes(scriptText);
      await pptx.writeFile({ fileName: `${name}-3mt.pptx` });
    } catch { onError("The PowerPoint didn't finish. Try again."); }
    finally { setBusy(""); }
  }

  return (
    <>
      <div className="stage" style={{ width, height: SLIDE_H * scale, borderRadius: 16 }}>
        <div style={{ width: SLIDE_W, height: SLIDE_H, transform: `scale(${scale})`, transformOrigin: "top left" }}>
          <SlideView slide={slide} image={image} presenter={presenter} />
        </div>
      </div>

      <div className="actions">
        <button type="button" className="btn" onClick={savePptx} disabled={!!busy}>{busy === "pptx" ? "Making the PowerPoint" : "Save as PowerPoint"}</button>
        <button type="button" className="btn quiet" onClick={savePng} disabled={!!busy}>{busy === "png" ? "Making the image" : "Save as image"}</button>
        <p className="hint">The script goes in the PowerPoint's speaker notes.</p>
      </div>

      <div className="folds">
        <Fold open title="Your script" note={`${mmss(seconds)} at a relaxed pace`} tone={seconds > 180 ? "warn" : "good"}>
          {seconds > 180 && <p className="note" style={{ margin: "0 0 14px" }}>Trim a little to stay under 3:00.</p>}
          {talk.script.map((p, i) => <div className="part" key={i}><b>{p.part}</b><p>{p.text}</p></div>)}
          <button type="button" className="text-btn" onClick={() => copy(scriptText, "s")}>{copied ? "Copied" : "Copy script"}</button>
        </Fold>
        <Fold title="Edit the slide">
          <input value={slide.title} onChange={edit("title")} placeholder="Talk title" aria-label="Talk title" />
          <div className="pair">
            <input value={slide.bigStat} onChange={edit("bigStat")} placeholder="Big number" aria-label="Big number" />
            <input value={slide.statLabel} onChange={edit("statLabel")} placeholder="What it means" aria-label="What the number means" />
          </div>
          <input value={slide.takeaway} onChange={edit("takeaway")} placeholder="One takeaway" aria-label="Takeaway" />
          <div className="pair">
            <input value={presenter.name} onChange={who("name")} placeholder="Your name" aria-label="Your name" />
            <input value={presenter.school} onChange={who("school")} placeholder="University" aria-label="University" />
          </div>
          <p className="hint">Built for the usual 3MT rules: one slide, no animation. Check your own competition's rules too.</p>
        </Fold>
        <FactFold check={check} />
      </div>

      <div aria-hidden className="off">
        <div ref={exportRef} style={{ width: SLIDE_W, height: SLIDE_H }}>
          <SlideView slide={slide} image={image} presenter={presenter} />
        </div>
      </div>
    </>
  );
}
