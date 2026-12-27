import { useEffect, useMemo, useRef, useState } from "react";
import { VW, VH, timeline, draw, loadFonts, makeVideo } from "./storyVideo.js";
import { canShareFiles, slug } from "./exportImages.js";
import { CaptionFold, FactFold, Fold, Icon, saveFile, useCopy, useWidth } from "./ui.jsx";

const DM = "https://ig.me/m/paperdrop.app";

function Player({ tl, assets }) {
  const vw = useWidth();
  const width = Math.min(330, vw - 90);
  const ref = useRef(null), bar = useRef(null), clock = useRef(0);
  const [playing, setPlaying] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => { clock.current = Math.min(clock.current, tl.total - 0.1); }, [tl]);
  useEffect(() => {
    const cv = ref.current, x = cv.getContext("2d");
    const k = cv.width / VW;
    let raf, last = performance.now(), live = true;
    const paint = () => { x.setTransform(k, 0, 0, k, 0, 0); draw(x, clock.current, tl, assets); if (bar.current) bar.current.style.width = `${(clock.current / tl.total) * 100}%`; };
    const step = now => {
      if (!live) return;
      clock.current = (clock.current + Math.min(0.1, (now - last) / 1000)) % tl.total;
      last = now; paint(); raf = requestAnimationFrame(step);
    };
    if (!playing && clock.current === 0) clock.current = 0.7; // a full first frame, not a blank one
    loadFonts().then(() => { if (live) paint(); });
    if (playing) raf = requestAnimationFrame(step);
    return () => { live = false; cancelAnimationFrame(raf); };
  }, [tl, assets, playing]);

  return (
    <>
      <div className="stage" style={{ width, height: (width * VH) / VW }}>
        <canvas ref={ref} width={VW / 1.5} height={VH / 1.5} role="img" aria-label="Video preview" />
        <button type="button" className="tap" onClick={() => setPlaying(p => !p)} aria-label={playing ? "Pause" : "Play"}>
          {!playing && <span><Icon.play size={34} /></span>}
        </button>
      </div>
      <div className="bar" style={{ width }}><i ref={bar} style={{ width: 0 }} /></div>
    </>
  );
}

export default function Story({ video, image, paper, check, caption, onScenes, onError }) {
  const [img, setImg] = useState(null);
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [copied, copy] = useCopy();
  const job = useRef(null);

  useEffect(() => {
    setImg(null);
    if (!image?.dataUrl) return;
    let live = true;
    const el = new Image();
    el.onload = () => { if (live && el.naturalWidth) setImg(el); };
    el.src = image.dataUrl;
    return () => { live = false; };
  }, [image]);

  const tl = useMemo(() => timeline(video.scenes), [video.scenes]);
  const assets = useMemo(() => ({ img, image: img ? image : null, paper }), [img, image, paper]);
  // Any change to the words or the picture means the saved file is out of date.
  useEffect(() => { job.current?.abort(); setFile(null); setProgress(null); }, [tl, assets]);
  useEffect(() => () => job.current?.abort(), []);

  async function make() {
    const ctl = new AbortController();
    job.current = ctl;
    setProgress(0); onError("");
    try {
      const f = await makeVideo(tl, assets, slug(video.title), setProgress, ctl.signal);
      if (!ctl.signal.aborted) setFile(f);
    } catch (e) {
      if (e?.name === "AbortError") return;
      onError(e?.message === "unsupported" ? "This browser can't save video. Open PaperDrop in Chrome or Safari and try again." : "The video didn't finish. Keep this tab open and try again.");
    } finally { if (!ctl.signal.aborted) setProgress(null); }
  }
  async function save() {
    if (canShareFiles([file])) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e?.name === "AbortError") return; }
    }
    saveFile(file);
  }

  const perRow = useWidth() < 520 ? 27 : 52;
  const script = video.scenes.map(s => s.say).join("\n");
  const request = `Hi PaperDrop! Could you make a 3D video of this paper?\n${paper?.title || video.title}${paper?.doi ? `\nhttps://doi.org/${paper.doi}` : ""}`;
  const edit = (i, say) => onScenes(video.scenes.map((s, j) => j === i ? { ...s, say } : s));

  return (
    <>
      <Player tl={tl} assets={assets} />
      <div className="actions">
        {file
          ? <button type="button" className="btn" onClick={save}>Save video</button>
          : <button type="button" className="btn" onClick={make} disabled={progress !== null}>{progress === null ? "Get the video" : `Making it, ${Math.round(progress * 100)}%`}</button>}
        <p className="hint">{file ? "Add a trending sound when you post it." : progress === null ? `${Math.round(tl.total)} seconds, sized for Reels, Shorts and TikTok` : "Keep this page open until it's done."}</p>
      </div>

      <div className="folds">
        <Fold title="Edit the script">
          <ul className="lines">
            {video.scenes.map((s, i) => (
              <li key={i}><span className="em" aria-hidden="true">{s.emoji}</span><textarea value={s.say} rows={Math.max(1, Math.ceil(s.say.length / perRow))} maxLength={160} aria-label={`Line ${i + 1}`} onChange={e => edit(i, e.target.value.replace(/\n/g, " "))} /></li>
            ))}
          </ul>
          <p className="hint">The preview updates as you type. Clear a line to drop that scene.</p>
          <button type="button" className="text-btn" onClick={() => copy(script, "s")}>{copied ? "Copied" : "Copy script"}</button>
        </Fold>
        <CaptionFold text={caption} />
        <FactFold check={check} />
      </div>

      <div className="ask">
        <b>Want it in 3D?</b>
        <p>We animate some papers ourselves, for free, like our raccoon Reel. Send us yours on Instagram.</p>
        <a className="btn quiet" href={DM} target="_blank" rel="noreferrer" onClick={() => copy(request, "dm")}>Ask for a 3D video</a>
        <p className="hint" style={{ marginBottom: 0 }}>Your paper's title and link are copied, so you can paste them in the message.</p>
      </div>
    </>
  );
}
