# PaperDrop

**You spent years on it. Give it 45 seconds.**

**Try it:** https://paperdrop-iota.vercel.app

PaperDrop turns a research paper into something people want to watch, swipe or listen to. Paste a paper link (DOI, journal page, arXiv, PubMed or PMC) or the abstract, pick what it should become, and post it. Free, no account.

## What it makes

- **A short video:** a story told as a chain of problems, about 40 seconds long, with moving captions. Edit any line and the preview updates. The 1080 × 1920 MP4 is made in your browser, so nothing is uploaded.
- **A carousel:** six slides, from a cover that hooks to the source. Images are 1080 × 1350, the portrait size Instagram and LinkedIn use.
- **A 3MT slide:** one static 16:9 slide and a script under three minutes, saved as PowerPoint with the script in the speaker notes.

Plus:

- **A visible fact check:** every number is matched against the abstract, and each claim comes with the line of the abstract it rests on. Anything that can't be matched is flagged.
- **A ready-to-paste caption** with hashtags, the paper's title and its DOI link.
- **Three audiences:** general public, students or fellow scientists, each with its own depth and vocabulary.
- **Day and night mode:** follows your device until you choose.
- **Short share links:** every carousel can get its own link (`/c/<id>`) that opens it for anyone, with a button to make their own.
- **Real topic images:** your topic gets a freely licensed picture of the topic from Wikimedia Commons, always credited. No photos of people.

## Where the paper details come from

Paste a link and PaperDrop looks the paper up in free scholarly databases: OpenAlex, Crossref, Europe PMC, Semantic Scholar and arXiv, falling back to the citation tags on the publisher's own page. The citation card uses those real details, and the cards are told never to invent numbers that aren't in the abstract.

## Why

Most research never leaves the journal. PaperDrop is for scientists, students and science communicators who want to share real findings in the format people actually scroll through, while still pointing readers back to the original paper.

## Tech stack

- React 18 + Vite 5
- Claude (via `api/chat.js`, a Vercel Edge Function) for turning the abstract into cards, caption, hashtags and source quotes
- OpenAlex, Crossref, Europe PMC, Semantic Scholar and arXiv APIs for paper lookup (`api/paper.js`)
- Wikipedia and Wikimedia Commons for freely licensed topic images (`api/image.js`)
- Vercel Blob for share links (`api/share.js`)
- html-to-image and JSZip for image export, PptxGenJS for the 3MT slide
- WebCodecs and mp4-muxer for the video, drawn frame by frame on a canvas (`src/storyVideo.js`)
- Gabarito and Figtree typefaces, self-hosted

## Run it locally

```bash
git clone https://github.com/zeitgeist-hq/PaperDrop.git
cd PaperDrop
npm install
npm run dev
```

The card generator calls `/api/chat`, which runs as a Vercel function. To use it locally, run with the Vercel CLI (`vercel dev`) and set your own key:

```bash
export ANTHROPIC_API_KEY=your_key_here
```

## Deploy

1. Import the repo into Vercel.
2. Add `ANTHROPIC_API_KEY` under Project Settings, Environment Variables.
3. Create a Blob store under Storage and connect it to the project (this adds `BLOB_READ_WRITE_TOKEN`, which share links need).
4. Optional: set `ALLOWED_ORIGINS` (comma-separated) if you serve PaperDrop from a custom domain, and `PAPERDROP_MODEL` to change the Claude model.
5. Deploy.

The API route only accepts an abstract (up to 5,000 characters) from PaperDrop's own site. The prompt, model and token limit are fixed on the server, so the endpoint can't be used as a general proxy for your API key.

## Roadmap

- Figures from the paper itself, for open-access papers under CC BY
- Per-user rate limiting on the API route
- Custom color themes

## Contributing

Issues and pull requests are welcome. If you have an idea for a new card type or a better layout, open an issue first so we can talk it through.

## License

MIT. See [LICENSE](LICENSE).
