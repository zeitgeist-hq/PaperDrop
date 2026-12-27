// Turns a story script into a captioned 1080 x 1920 video. The preview and the
// saved file use the same draw function, so what plays is what gets saved.
import { isPhoto } from "./Card.jsx";

export const VW = 1080;
export const VH = 1920;
const FPS = 30;
const PUSH = 0.28;
const END = 3.6;
const FONT = '"Gabarito Variable", "Trebuchet MS", system-ui, sans-serif';
const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const SKIES = [["#241563", "#7b45f0"], ["#08357f", "#2c8dff"], ["#7d1450", "#ff5fa2"], ["#0a5a56", "#16b9a4"], ["#8a3f00", "#ffae1f"], ["#3b1780", "#c350dc"]];

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = t => 1 - Math.pow(1 - clamp(t), 3);
const back = t => { t = clamp(t); return 1 + 2.9 * Math.pow(t - 1, 3) + 1.9 * Math.pow(t - 1, 2); };
const count = t => (t.trim().match(/\S+/g) || []).length;

// Captions change every few words, breaking at punctuation where possible.
function phrases(say) {
  const out = [];
  for (const part of say.match(/[^.!?,;:]+[.!?,;:]*(?=\s|$)|\S+/g) || [say]) {
    const w = part.trim().split(/\s+/).filter(Boolean);
    const n = Math.ceil(w.length / 5);
    const size = Math.ceil(w.length / n);
    for (let i = 0; i < w.length; i += size) out.push(w.slice(i, i + size).join(" "));
  }
  return out.reduce((a, p) => {
    if (a.length && count(p) === 1 && count(a[a.length - 1]) < 5 && !/[.!?]$/.test(a[a.length - 1])) a[a.length - 1] += ` ${p}`; else a.push(p);
    return a;
  }, []);
}

export function timeline(scenes) {
  let t = 0;
  const kept = scenes.filter(s => s.say.trim());
  const list = (kept.length ? kept : [{ ...scenes[0], say: "..." }]).map((s, i) => {
    const dur = Math.max(1.9, count(s.say) / 2.7 + 0.6);
    const ps = phrases(s.say), total = ps.reduce((n, p) => n + p.length + 4, 0);
    let at = 0;
    const caps = ps.map(p => { const c = { text: p, at }; at += ((p.length + 4) / total) * (dur - 0.15); return c; });
    const out = { ...s, i, start: t, dur, caps };
    t += dur;
    return out;
  });
  return { list, end: t, total: t + END };
}

function wrap(x, text, max) {
  const lines = [];
  let line = "";
  for (const w of text.split(/\s+/)) {
    const next = line ? `${line} ${w}` : w;
    if (x.measureText(next).width > max && line) { lines.push(line); line = w; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function cover(x, img, t, dur, i) {
  const p = clamp(t / dur), zoom = 1.04 + 0.1 * (i % 2 ? 1 - p : p) + (i % 3) * 0.08;
  const k = Math.max(VW / img.naturalWidth, VH / img.naturalHeight) * zoom;
  const w = img.naturalWidth * k, h = img.naturalHeight * k;
  // Drift sideways across wide pictures, so an off-center subject still gets seen.
  const fx = i % 2 ? 0.72 - 0.44 * p : 0.28 + 0.44 * p, fy = 0.45;
  x.drawImage(img, (VW - w) * fx, (VH - h) * fy, w, h);
}

// A tiny copy stretched large reads as a blur, and works in every browser.
const soft = new WeakMap();
function softCopy(img) {
  if (!soft.has(img)) {
    const c = document.createElement("canvas");
    c.width = 27; c.height = 48;
    const k = Math.max(27 / img.naturalWidth, 48 / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
    c.getContext("2d").drawImage(img, (27 - w) / 2, (48 - h) / 2, w, h);
    soft.set(img, c);
  }
  return soft.get(img);
}

function scene(x, s, t, img, photo) {
  const [a, b] = SKIES[s.i % SKIES.length];
  const number = /\d/.test(s.key || "");
  const showPhoto = img && !number && (s.i % 3 === 0 || s.i === 1);
  const g = x.createLinearGradient(0, 0, VW * 0.4, VH);
  g.addColorStop(0, b); g.addColorStop(1, a);
  x.fillStyle = g; x.fillRect(0, 0, VW, VH);
  const pop = back((t - 0.08) / 0.38);

  if (showPhoto && photo && img.naturalWidth / img.naturalHeight > 1.15) {
    // A wide picture would lose its subject in a tall crop, so show nearly all
    // of it in a frame, over a soft blurred copy of itself.
    x.imageSmoothingQuality = "high";
    x.drawImage(softCopy(img), -60, -100, VW + 120, VH + 200);
    x.fillStyle = "rgba(18,10,46,.5)"; x.fillRect(0, 0, VW, VH);
    const p = clamp(t / s.dur), ar = img.naturalWidth / img.naturalHeight;
    const w = 1000, h = w / Math.min(ar, 1.3), k = 0.9 + 0.1 * Math.max(0, pop);
    x.save();
    x.translate(VW / 2, 720); x.scale(k, k);
    x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, 48); x.clip();
    const z = 1.02 + 0.08 * (s.i % 2 ? 1 - p : p), ih = h * z, iw = ih * ar;
    x.drawImage(img, -w / 2 + (w - iw) * (s.i % 2 ? 1 - p : p), -ih / 2, iw, ih);
    x.restore();
    return;
  }
  if (showPhoto && photo) {
    cover(x, img, t, s.dur, s.i);
    const d = x.createLinearGradient(0, 700, 0, VH);
    d.addColorStop(0, "rgba(18,10,46,0)"); d.addColorStop(0.55, "rgba(18,10,46,.62)"); d.addColorStop(1, "rgba(18,10,46,.9)");
    x.fillStyle = d; x.fillRect(0, 0, VW, VH);
    return;
  }
  x.fillStyle = "rgba(255,255,255,.10)";
  x.beginPath(); x.arc(VW / 2, 760, Math.max(0, 430 * pop + Math.sin(t * 1.8) * 8), 0, 7); x.fill();
  x.save();
  x.translate(VW / 2, 760 + Math.sin(t * 2.6) * 10);
  if (showPhoto) {
    const k = Math.max(0.01, pop), box = 760, r = Math.min(box * 0.86 / img.naturalWidth, box * 0.86 / img.naturalHeight);
    x.scale(k, k);
    x.fillStyle = "#fff"; x.beginPath(); x.roundRect(-box / 2, -box / 2, box, box, 60); x.fill();
    x.drawImage(img, -img.naturalWidth * r / 2, -img.naturalHeight * r / 2, img.naturalWidth * r, img.naturalHeight * r);
  } else if (number) {
    const raw = s.key.replace(/[.,]$/, ""), n = parseFloat(raw.replace(/,/g, "").match(/\d+(\.\d+)?/)?.[0]);
    const dec = (raw.match(/\d\.(\d+)/)?.[1] || "").length, run = ease((t - 0.1) / 0.9);
    const text = Number.isFinite(n) ? raw.replace(/\d[\d,]*(\.\d+)?/, run >= 1 ? "$&" : (n * run).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: raw.includes(",") })) : raw;
    let size = 400;
    x.font = `800 ${size}px ${FONT}`;
    size *= Math.min(1, 900 / x.measureText(raw).width);
    x.font = `800 ${size}px ${FONT}`;
    x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff";
    x.fillText(text, 0, 0);
    x.font = `190px ${EMOJI}`; x.fillText(s.emoji, 0, -400);
  } else {
    const k = Math.max(0.01, pop);
    x.scale(k, k); x.rotate(Math.sin(t * 2.1) * 0.045);
    x.font = `470px ${EMOJI}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff";
    x.fillText(s.emoji, 0, 20);
  }
  x.restore();
}

function caption(x, s, t) {
  let c = s.caps[0];
  for (const p of s.caps) if (t >= p.at) c = p;
  const key = (s.key || "").toLowerCase().replace(/[^\p{L}\p{N}%]/gu, "");
  let size = s.caps.length === 1 && count(c.text) <= 3 ? 134 : 106;
  x.font = `800 ${size}px ${FONT}`;
  let lines = wrap(x, c.text, 940);
  const widest = Math.max(...lines.map(l => x.measureText(l).width));
  if (widest > 940) { size *= 940 / widest; x.font = `800 ${size}px ${FONT}`; lines = wrap(x, c.text, 942); }
  const k = 0.84 + 0.16 * back((t - c.at) / 0.17);
  x.save();
  x.translate(VW / 2, 1385); x.scale(k, k);
  x.textAlign = "left"; x.textBaseline = "middle"; x.lineJoin = "round";
  lines.forEach((l, li) => {
    const y = (li - (lines.length - 1) / 2) * size * 1.08;
    let px = -x.measureText(l).width / 2;
    for (const w of l.split(" ")) {
      const bare = w.toLowerCase().replace(/[^\p{L}\p{N}%]/gu, "");
      x.strokeStyle = "rgba(18,10,40,.92)"; x.lineWidth = size * 0.17; x.strokeText(w, px, y);
      x.fillStyle = key && bare && (bare === key || (/\d/.test(key) && bare.includes(key))) ? "#ffd21f" : "#fff"; x.fillText(w, px, y);
      px += x.measureText(`${w} `).width;
    }
  });
  x.restore();
}

function endCard(x, t, paper, image) {
  const g = x.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, "#241563"); g.addColorStop(0.7, "#6a2f8f"); g.addColorStop(1, "#ff7f6b");
  x.fillStyle = g; x.fillRect(0, 0, VW, VH);
  const show = (d, y, fn) => { const k = ease((t - d) / 0.35); if (k <= 0) return; x.save(); x.globalAlpha = k; x.translate(VW / 2, y + (1 - k) * 40); fn(); x.restore(); };
  x.textAlign = "center"; x.textBaseline = "middle";
  show(0.05, 470, () => { x.fillStyle = "#ffd21f"; x.font = `800 84px ${FONT}`; x.fillText("Read the paper", 0, 0); });
  show(0.2, 600, () => {
    let size = 60, lines;
    do { x.font = `600 ${size}px ${FONT}`; lines = wrap(x, paper?.title || "", 880); size -= 4; } while (lines.length > 6 && size > 30);
    x.fillStyle = "#fff"; lines.forEach((l, i) => x.fillText(l, 0, i * (size + 4) * 1.18));
    const y = lines.length * (size + 4) * 1.18 + 40;
    x.font = `500 40px ${FONT}`; x.fillStyle = "rgba(255,255,255,.85)";
    const who = paper?.authors?.length ? `${paper.authors[0]}${paper.authors.length > 1 ? " et al." : ""}` : "";
    wrap(x, [who, [paper?.journal, paper?.year].filter(Boolean).join(" ")].filter(Boolean).join(", "), 880).slice(0, 2).forEach((l, i) => x.fillText(l, 0, y + i * 52));
    if (paper?.doi) { x.font = `500 32px ${FONT}`; x.fillStyle = "rgba(255,255,255,.7)"; x.fillText(`doi.org/${paper.doi}`.slice(0, 60), 0, y + 116); }
  });
  show(0.45, 1330, () => { x.font = `700 44px ${FONT}`; const s = "Made with @paperdrop.app", w = x.measureText(s).width + 84; x.fillStyle = "rgba(20,12,46,.6)"; x.beginPath(); x.roundRect(-w / 2, -46, w, 92, 46); x.fill(); x.fillStyle = "#fff"; x.fillText(s, 0, 3); });
  if (image) show(0.6, 1450, () => { x.font = `500 27px ${FONT}`; x.fillStyle = "rgba(255,255,255,.8)"; wrap(x, `Image: ${image.credit}, ${image.license}, Wikimedia Commons`, 860).slice(0, 2).forEach((l, i) => x.fillText(l, 0, i * 36)); });
}

export function draw(x, t, tl, { img, image, paper }) {
  const photo = image && isPhoto(image);
  if (t >= tl.end) {
    const q = t - tl.end, last = tl.list[tl.list.length - 1], e = ease(q / PUSH);
    if (e < 1) { x.save(); x.translate(0, -e * VH); scene(x, last, last.dur, img, photo); x.restore(); }
    x.save(); x.translate(0, (1 - e) * VH); endCard(x, q, paper, image); x.restore();
    return;
  }
  const s = tl.list.findLast?.(q => t >= q.start) || [...tl.list].reverse().find(q => t >= q.start) || tl.list[0];
  const q = t - s.start, e = s.i ? ease(q / PUSH) : 1, prev = tl.list[tl.list.indexOf(s) - 1];
  const clip = (dx, fn) => { x.save(); x.translate(dx, 0); x.beginPath(); x.rect(0, 0, VW, VH); x.clip(); fn(); x.restore(); };
  if (e < 1 && prev) clip(-e * VW, () => scene(x, prev, prev.dur, img, photo));
  clip((1 - e) * VW, () => scene(x, s, q, img, photo));
  caption(x, s, q);
  x.font = `600 32px ${FONT}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "rgba(255,255,255,.75)"; x.fillText("@paperdrop.app", VW / 2, 1560);
}

export async function loadFonts() {
  try { await Promise.all([600, 700, 800].map(w => document.fonts.load(`${w} 80px "Gabarito Variable"`, "Paper 123"))); } catch { /* fall back to the system font */ }
}

async function pickCodec() {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") return null;
  for (const codec of ["avc1.640028", "avc1.4d0028", "avc1.42e028"]) {
    const config = { codec, width: VW, height: VH, bitrate: 9_000_000, framerate: FPS, avc: { format: "avc" } };
    try { if ((await VideoEncoder.isConfigSupported(config)).supported) return config; } catch { /* try the next one */ }
  }
  return null;
}

// Draws every frame and encodes it in the browser, so nothing is uploaded.
export async function makeVideo(tl, assets, name, onProgress, signal) {
  const config = await pickCodec();
  if (!config) throw new Error("unsupported");
  const { Muxer, ArrayBufferTarget } = await import("mp4-muxer");
  await loadFonts();
  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: "avc", width: VW, height: VH, frameRate: FPS }, fastStart: "in-memory" });
  let failed = null;
  const enc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: e => { failed = e; } });
  enc.configure(config);
  const cv = document.createElement("canvas");
  cv.width = VW; cv.height = VH;
  const x = cv.getContext("2d", { alpha: false });
  const n = Math.round(tl.total * FPS);
  try {
    for (let i = 0; i < n; i++) {
      if (signal?.aborted) throw new DOMException("stopped", "AbortError");
      if (failed) throw failed;
      draw(x, i / FPS, tl, assets);
      const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
      enc.encode(f, { keyFrame: i % 60 === 0 });
      f.close();
      while (enc.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 4));
      if (i % 6 === 0) { onProgress?.(i / n); await new Promise(r => setTimeout(r, 0)); }
    }
    await enc.flush();
    if (failed) throw failed;
  } finally { if (enc.state !== "closed") enc.close(); }
  muxer.finalize();
  onProgress?.(1);
  return new File([muxer.target.buffer], `${name}.mp4`, { type: "video/mp4" });
}
