import { useEffect, useRef, useState } from "react";
import { CardView, CARD_W, CARD_H } from "./Card.jsx";
import { renderCards, canShareFiles, downloadZip, slug } from "./exportImages.js";
import { CaptionFold, FactFold, Fold, Icon, useCopy, useWidth } from "./ui.jsx";

export default function Carousel({ cards, image, check, caption, paper, shareUrl, onShare, sharing, onCredit, onError, readOnly }) {
  const vw = useWidth();
  const width = Math.min(430, vw - 40);
  const scale = width / CARD_W;
  const [at, setAt] = useState(0);
  const [files, setFiles] = useState(null);
  const [busy, setBusy] = useState(false);
  const [copied, copy] = useCopy();
  const touch = useRef(null), nodes = useRef([]);
  const go = d => setAt(a => Math.max(0, Math.min(cards.length - 1, a + d)));
  const checked = i => check?.perCard?.[i]?.numbers?.length > 0 && check.perCard[i].allOk;

  useEffect(() => { setFiles(null); }, [cards, image]);

  async function make() {
    setBusy(true); onError("");
    try {
      await new Promise(r => setTimeout(r, 50));
      setFiles(await renderCards(nodes.current.slice(0, cards.length), slug(paper?.title || cards[0]?.headline)));
    } catch { onError("The images didn't finish. Try again."); }
    finally { setBusy(false); }
  }
  async function save() {
    if (canShareFiles(files)) {
      try { await navigator.share({ files }); return; } catch (e) { if (e?.name === "AbortError") return; }
    }
    await downloadZip(files, slug(paper?.title || cards[0]?.headline));
  }

  return (
    <>
      <div className="stage" style={{ width, height: CARD_H * scale }} role="group" aria-label={`Slide ${at + 1} of ${cards.length}`}
        onTouchStart={e => { touch.current = e.touches[0].clientX; }}
        onTouchEnd={e => { const d = e.changedTouches[0].clientX - (touch.current ?? e.changedTouches[0].clientX); if (Math.abs(d) > 40) go(d < 0 ? 1 : -1); touch.current = null; }}>
        <div style={{ width: CARD_W, height: CARD_H, transform: `scale(${scale})`, transformOrigin: "top left" }}>
          <CardView card={cards[at]} index={at} total={cards.length} image={image} checked={checked(at)} />
        </div>
      </div>
      <div className="turn">
        <button type="button" onClick={() => go(-1)} disabled={at === 0} aria-label="Previous slide"><Icon.prev /></button>
        <span>{at + 1} of {cards.length}</span>
        <button type="button" onClick={() => go(1)} disabled={at === cards.length - 1} aria-label="Next slide"><Icon.next /></button>
      </div>

      {!readOnly && (
        <div className="actions">
          {files
            ? <button type="button" className="btn" onClick={save}>Save {files.length} images</button>
            : <button type="button" className="btn" onClick={make} disabled={busy}>{busy ? "Making images" : "Make the images"}</button>}
          <button type="button" className="btn quiet" disabled={sharing} onClick={() => shareUrl ? copy(shareUrl, "l") : onShare(url => copy(url, "l"))}>
            {sharing ? "Creating link" : copied ? "Link copied" : shareUrl ? "Copy share link" : "Get a share link"}
          </button>
          {files && <p className="hint">On a phone, choose Save Images to put them in Photos.</p>}
        </div>
      )}

      <div className="folds">
        <CaptionFold text={caption} />
        <FactFold check={check} />
        {!readOnly && cards[0]?.type === "cover" && (
          <Fold title="Cover credit" note={(cards[0].institution || "").length > 24 ? "" : cards[0].institution}>
            <input value={cards[0].institution || ""} onChange={e => onCredit(e.target.value)} aria-label="University or lab on the cover" />
            <p className="hint">Filled in from the author list. Fix it if the wrong university shows up.</p>
          </Fold>
        )}
      </div>

      {/* Full-size copies, off screen, used only to make the images. */}
      {!readOnly && (
        <div aria-hidden className="off">
          {cards.map((c, i) => (
            <div key={i} ref={el => { nodes.current[i] = el; }} style={{ width: CARD_W, height: CARD_H }}>
              <CardView card={c} index={i} total={cards.length} image={image} checked={checked(i)} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
