import { useEffect, useMemo, useRef, useState } from "react";
import { factCheck } from "./factcheck.js";
import { Icon, Raccoon, ThemeSwitch } from "./ui.jsx";
import Story from "./Story.jsx";
import Carousel from "./Carousel.jsx";
import ThreeMTView from "./ThreeMT.jsx";

const INSTAGRAM = "https://www.instagram.com/paperdrop.app/";
const SOURCE = "https://github.com/zeitgeist-hq/PaperDrop";
const EXAMPLE = "10.1016/j.anbehav.2026.123491";
const KINDS = [
  { id: "video", name: "Short video", tab: "Video", icon: Icon.video, about: "About 40 seconds, with captions", make: "Make the video" },
  { id: "carousel", name: "Carousel", tab: "Carousel", icon: Icon.carousel, about: "Six slides, ready to post", make: "Make the carousel" },
  { id: "3mt", name: "3MT slide", tab: "3MT", icon: Icon.slide, about: "One slide, three minute script", make: "Make the 3MT slide" },
];
const FIELD = { video: "video", carousel: "result", "3mt": "talk" };
const kindOf = id => KINDS.find(k => k.id === id);
const byline = p => {
  const who = p?.authors?.length ? `${p.authors[0]}${p.authors.length > 1 ? " and others" : ""}` : "";
  const where = [p?.journal, p?.year].filter(Boolean).join(", ");
  return [who, where].filter(Boolean).join(" in ");
};
const looksLikeLink = t => t.length < 400 && (/^https?:\/\//i.test(t) || /\b10\.\d{4,9}\//.test(t) || /arxiv|pubmed|pmid|\bPMC\d+/i.test(t) || /^\S+\.\S+\/\S+$/.test(t));

export default function PaperDrop() {
  const [step, setStep] = useState("start"); // start, choose, result, shared
  const [input, setInput] = useState("");
  const [note, setNote] = useState("");
  const [finding, setFinding] = useState(false);
  const [typing, setTyping] = useState(false);
  const [paper, setPaper] = useState(null);
  const [abstract, setAbstract] = useState("");
  const [kind, setKind] = useState("video");
  const [audience, setAudience] = useState("public");
  const [made, setMade] = useState({}); // one finished piece per kind
  const [loading, setLoading] = useState("");
  const [err, setErr] = useState("");
  const [image, setImage] = useState(null);
  const [credit, setCredit] = useState(null);
  const [shareId, setShareId] = useState("");
  const [sharing, setSharing] = useState(false);
  const title = useRef(null), box = useRef(null), imageReq = useRef(0), run = useRef(0);

  // Open a carousel from a short link: /c/<id>
  useEffect(() => {
    const m = window.location.pathname.match(/^\/c\/([A-Za-z0-9]{8})$/);
    if (!m) return;
    setStep("shared"); setLoading("shared");
    fetch(`/api/share?id=${m[1]}`).then(r => r.json()).then(d => {
      if (!d.carousel) throw new Error();
      const c = d.carousel;
      setMade({ carousel: { cards: c.cards, caption: c.caption, hashtags: c.hashtags, facts: c.facts } });
      setAbstract(c.abstract || ""); setPaper(c.paper); setShareId(m[1]);
      if (c.image) loadImage(c.image);
    }).catch(() => setErr("This link doesn't open a carousel. It may have been typed wrong.")).finally(() => setLoading(""));
  }, []);

  // The phone's back button steps back through the app instead of leaving it.
  const latest = useRef({});
  latest.current = { abstract, made };
  useEffect(() => {
    const on = e => {
      const s = e.state?.step || "start";
      if (window.location.pathname !== "/") { window.location.reload(); return; }
      run.current++; setLoading(""); setErr("");
      setStep(s === "result" && !Object.keys(latest.current.made).length ? "choose" : s !== "start" && !latest.current.abstract && !latest.current.made ? "start" : s);
    };
    window.addEventListener("popstate", on);
    return () => window.removeEventListener("popstate", on);
  }, []);
  function goTo(s) {
    if (window.location.pathname !== "/" || window.history.state?.step !== s) window.history.pushState({ step: s }, "", "/");
    setStep(s);
  }
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [step]);
  useEffect(() => {
    const el = box.current;
    if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; }
  }, [input, step]);

  // Pull the picture into the page once, so previews and exports never refetch it.
  async function loadImage(img) {
    const req = ++imageReq.current;
    try {
      const res = await fetch(`/api/image?src=${encodeURIComponent(img.url)}`);
      if (!res.ok || !(res.headers.get("content-type") || "").startsWith("image/")) throw new Error("image");
      const blob = await res.blob();
      const dataUrl = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
      if (req === imageReq.current) setImage({ ...img, dataUrl });
    } catch { if (req === imageReq.current) setImage(null); }
  }

  function clearWork() {
    run.current++; imageReq.current++;
    setMade({}); setImage(null); setCredit(null); setShareId(""); setErr(""); setLoading("");
  }
  function startOver() {
    clearWork(); setPaper(null); setAbstract(""); setInput(""); setNote("");
    goTo("start");
  }

  async function begin(value = input) {
    const text = value.trim();
    if (!text || finding) return;
    setNote("");
    if (!looksLikeLink(text)) {
      if (text.split(/\s+/).length < 25) { setNote("That's too short to be an abstract. Paste the full abstract, or the paper's link or DOI."); return; }
      if (text.length > 5000) { setNote("That's longer than an abstract. Paste just the abstract, up to 5,000 characters."); return; }
      clearWork(); setPaper(null); setAbstract(text); setInput(""); goTo("choose");
      return;
    }
    setFinding(true);
    try {
      const res = await fetch("/api/paper", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ input: text }) });
      const data = await res.json();
      if (!res.ok || !data.paper) { setNote(data.error || "We couldn't find that paper. Check the link, or paste the abstract instead."); return; }
      clearWork(); setPaper(data.paper); setAbstract(data.paper.abstract || ""); setInput(""); goTo("choose");
    } catch { setNote("The lookup didn't go through. Try again, or paste the abstract instead."); }
    finally { setFinding(false); }
  }

  async function make(k = kind) {
    if (!abstract.trim() || loading) return;
    const id = ++run.current;
    setKind(k); setErr(""); setLoading(k); goTo("result");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ abstract, audience, format: k, meta: paper ? { title: paper.title, authors: paper.authors, institutions: paper.institutions, journal: paper.journal, year: paper.year, doi: paper.doi } : undefined }),
      });
      const out = (await res.json())[FIELD[k]];
      if (id !== run.current) return;
      if (!out) throw new Error("failed");
      setMade(m => ({ ...m, [k]: out }));
      if (k === "carousel") { setCredit(null); setShareId(""); }
      if (out.imageQuery && !image) {
        fetch(`/api/image?q=${encodeURIComponent(out.imageQuery)}`).then(r => r.json()).then(d => { if (d.image && id === run.current) loadImage(d.image); }).catch(() => {});
      }
    } catch { if (id === run.current) setErr("That didn't work. Try again, or check that the abstract is complete."); }
    finally { if (id === run.current) setLoading(""); }
  }

  const cards = useMemo(() => {
    const base = made.carousel?.cards;
    if (!base || !paper) return base;
    return base.map(c => c.type === "cover" ? {
      ...c, institution: credit ?? (paper.institutions?.[0] || c.institution), journal: paper.journal || c.journal, year: paper.year || c.year,
    } : c.type !== "citation" ? c : {
      ...c, title: paper.title || c.title,
      authors: paper.authors?.length ? `${paper.authors[0]}${paper.authors.length > 1 ? " et al." : ""}` : c.authors,
      journal: paper.journal || c.journal, year: paper.year || c.year, doi: paper.doi || c.doi,
    });
  }, [made.carousel, paper, credit]);

  const check = useMemo(() => {
    const m = made[kind];
    if (!m) return null;
    const list = kind === "video" ? [{ type: "video", scenes: m.scenes }] : kind === "3mt" ? [{ type: "3mt", ...m.slide }, { type: "script", parts: m.script }] : cards;
    return factCheck(list, abstract, m.facts, paper || {});
  }, [made, kind, cards, abstract, paper]);

  const doi = paper?.doi || cards?.find(c => c.type === "citation")?.doi;
  const paperUrl = doi && doi !== "NA" ? `https://doi.org/${doi}` : paper?.url || "";
  const shareUrl = shareId ? `${window.location.origin}/c/${shareId}` : "";
  const caption = useMemo(() => {
    const m = made[kind];
    if (!m?.caption) return "";
    return [m.caption, paper?.title && `📄 ${paper.title}`, paperUrl && `Read the paper: ${paperUrl}`, kind === "carousel" && shareUrl && `Swipe the full story: ${shareUrl}`, "Made with @paperdrop.app", m.hashtags?.length && m.hashtags.map(h => `#${h}`).join(" ")].filter(Boolean).join("\n\n");
  }, [made, kind, paper, paperUrl, shareUrl]);

  async function share(done) {
    setSharing(true); setErr("");
    try {
      const m = made.carousel;
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cards, caption: m.caption, hashtags: m.hashtags, facts: m.facts, abstract, audience, image: image ? { url: image.url, credit: image.credit, license: image.license, source: image.source, topic: image.topic } : null, paper: paper ? { title: paper.title, doi: paper.doi, url: paper.url, year: paper.year } : null }),
      });
      const data = await res.json();
      if (!data.id) throw new Error();
      setShareId(data.id); done?.(`${window.location.origin}/c/${data.id}`);
    } catch { setErr("The share link didn't save. Try again."); }
    finally { setSharing(false); }
  }

  const now = kindOf(kind);
  const piece = made[kind];
  const readLink = paperUrl && <p className="center" style={{ marginTop: 26 }}><a className="text-btn" href={paperUrl} target="_blank" rel="noreferrer">Read the full paper</a></p>;

  return (
    <div className="page">
      <header className="top">
        <button type="button" className="logo" onClick={startOver} aria-label="PaperDrop, start over"><Icon.drop size={26} />PaperDrop</button>
        <nav>
          <a className="icon-link" href={INSTAGRAM} target="_blank" rel="noreferrer" aria-label="PaperDrop on Instagram"><Icon.instagram size={23} /></a>
          <ThemeSwitch />
        </nav>
      </header>

      <main>
        {step === "start" && (
          <>
            <div className="hero center">
              <h1 ref={title} tabIndex={-1}>You spent years on it. Give it 45 seconds.</h1>
              <p>Paste your paper and get a short video, a carousel or a 3MT slide. It's free.</p>
            </div>
            <Raccoon mood={finding ? "wow" : typing || input ? "down" : "look"} />
            <form className="paste" onSubmit={e => { e.preventDefault(); begin(); }}>
              <textarea ref={box} rows={2} value={input} aria-label="Paper link, DOI or abstract" placeholder="Paste a paper link, DOI or abstract"
                autoCapitalize="none" autoCorrect="off" spellCheck={false}
                onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}
                onChange={e => { setInput(e.target.value); setNote(""); }}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); begin(); } }}
                onPaste={e => { const t = e.clipboardData.getData("text").trim(); if (!input && looksLikeLink(t)) { e.preventDefault(); setInput(t); begin(t); } }} />
              <div className="paste-row"><button type="submit" className="btn" disabled={!input.trim() || finding}>{finding ? "Finding it" : "Start"}</button></div>
            </form>
            {note ? <p className="note center" role="alert">{note}</p>
              : <p className="try center">No paper handy? <button type="button" className="text-btn" disabled={finding} onClick={() => { setInput(`doi.org/${EXAMPLE}`); begin(EXAMPLE); }}>Try the raccoon study</button></p>}
          </>
        )}

        {step === "choose" && (
          <>
            <button type="button" className="back" onClick={startOver}><Icon.prev size={18} />Another paper</button>
            <div className="paper">
              <h1 ref={title} tabIndex={-1}>{paper?.title || "Your abstract"}</h1>
              {byline(paper) && <p className="by">{byline(paper)}</p>}
            </div>
            {paper && !paper.abstract
              ? <div style={{ marginTop: 20 }}><p style={{ marginBottom: 10 }}>This journal keeps the abstract private. Paste it here to go on.</p><div className="fold-in" style={{ padding: 0 }}><textarea rows={6} value={abstract} maxLength={5000} aria-label="Abstract" onChange={e => setAbstract(e.target.value)} /></div></div>
              : <div className="folds" style={{ marginTop: 20 }}><details className="fold"><summary>Read or edit the abstract</summary><div className="fold-in"><textarea rows={9} value={abstract} maxLength={5000} aria-label="Abstract" onChange={e => setAbstract(e.target.value)} /></div></details></div>}

            <fieldset className="kinds">
              <legend>What should it become?</legend>
              {KINDS.map(k => (
                <label className="kind" key={k.id}>
                  <input type="radio" name="kind" value={k.id} checked={kind === k.id} onChange={() => setKind(k.id)} />
                  <k.icon size={30} />
                  <div><b>{k.name}</b><span>{k.about}</span></div>
                </label>
              ))}
            </fieldset>
            <div className="row for" style={kind === "3mt" ? { visibility: "hidden" } : undefined}>
              <label htmlFor="aud">Written for</label>
              <select id="aud" value={audience} onChange={e => setAudience(e.target.value)}>
                <option value="public">General public</option><option value="students">Students</option><option value="scientists">Scientists</option>
              </select>
            </div>
            <button type="button" className="btn wide" disabled={!abstract.trim()} onClick={() => { setMade({}); make(kind); }}>{now.make}</button>
          </>
        )}

        {step === "result" && (
          <>
            <button type="button" className="back" onClick={() => { run.current++; setLoading(""); goTo("choose"); }}><Icon.prev size={18} />Back to options</button>
            <h1 ref={title} tabIndex={-1} className="off">{now.name}</h1>
            <div className="tabs" role="tablist" aria-label="What to make">
              {KINDS.map(k => <button type="button" key={k.id} role="tab" aria-selected={kind === k.id} disabled={!!loading && loading !== k.id} onClick={() => { setErr(""); setKind(k.id); }}>{k.tab}</button>)}
            </div>
            {loading === kind ? (
              <div className="wait" role="status">
                <Raccoon mood="down" />
                <div className="bar"><i /></div>
                <h2>{kind === "video" ? "Writing your story" : kind === "carousel" ? "Writing your slides" : "Writing your talk"}</h2>
                <p>{kind === "3mt" ? "This can take up to a minute." : "Usually under half a minute."}</p>
              </div>
            ) : !piece ? (
              <div className="wait" style={{ paddingTop: 10 }}>
                <Raccoon mood="look" />
                <div className="paste" style={{ padding: "44px 24px 28px" }}>
                  <h2 style={{ marginTop: 0 }}>{err ? "No luck this time" : `${now.name}, same paper`}</h2>
                  <p style={{ marginBottom: 20 }}>{err || `${now.about}.`}</p>
                  <button type="button" className="btn" onClick={() => make(kind)}>{err ? "Try again" : now.make}</button>
                </div>
              </div>
            ) : (
              <>
                {kind === "video" && <Story key={piece.title} video={piece} image={image} paper={paper} check={check} caption={caption} onError={setErr} onScenes={scenes => setMade(m => ({ ...m, video: { ...m.video, scenes } }))} />}
                {kind === "carousel" && <Carousel cards={cards} image={image} check={check} caption={caption} paper={paper} shareUrl={shareUrl} sharing={sharing} onShare={share} onError={setErr} onCredit={v => { setCredit(v); setShareId(""); }} />}
                {kind === "3mt" && <ThreeMTView talk={piece} image={image} paper={paper} check={check} onError={setErr} />}
                {err && <p className="note center" role="alert">{err}</p>}
                <p className="center" style={{ marginTop: 26 }}><button type="button" className="text-btn" onClick={() => make(kind)}>Write a new version</button></p>
                {readLink}
              </>
            )}
          </>
        )}

        {step === "shared" && (
          <div style={{ paddingTop: 14 }}>
            {loading ? <p className="center" role="status">Opening the carousel</p> : cards ? (
              <>
                <Carousel readOnly cards={cards} image={image} check={factCheck(cards, abstract, made.carousel.facts, paper || {})} caption="" paper={paper} onError={setErr} />
                <div className="actions"><button type="button" className="btn" onClick={startOver}>Make one from your paper</button></div>
                {readLink}
              </>
            ) : <div className="center" style={{ paddingTop: 40 }}><p>{err}</p><button type="button" className="btn" style={{ marginTop: 20 }} onClick={startOver}>Go to PaperDrop</button></div>}
          </div>
        )}
      </main>

      <footer>
        <p><a href={INSTAGRAM} target="_blank" rel="noreferrer">@paperdrop.app</a> and <a href={SOURCE} target="_blank" rel="noreferrer">open source code</a></p>
        {step === "start" && <p>Papers from OpenAlex, Crossref and others. Pictures from Wikimedia Commons.</p>}
      </footer>
    </div>
  );
}
