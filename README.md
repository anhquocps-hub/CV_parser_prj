# CV Parser and Editor

[![CI](https://github.com/anhquocps-hub/CV_parser_prj/actions/workflows/ci.yml/badge.svg)](https://github.com/anhquocps-hub/CV_parser_prj/actions/workflows/ci.yml)

Upload a PDF CV, check the sections it was split into, edit them, and download a
clean new PDF.

**Live app: https://cv-parser-prj.vercel.app**

The interface is in Vietnamese. CVs can be in Vietnamese or English. To try the
app without your own CV, use one of the fictional ones in
[`tests/fixtures/cv`](tests/fixtures/cv).

## Features

- **Upload:** drag and drop or a file button, up to 5 MB, with a separate message
  for a wrong format, a file that is too large and a scan without text. Scanned
  pages can be read by Gemini when the user agrees.
- **Review:** contact details, summary, experience, education, skills and
  projects. Other sections, such as certificates or awards, keep the name they have
  in the CV. Text that fits nowhere is shown as unclassified, not dropped.
- **Edit:** add, remove, undo and reorder entries, with inline validation and
  autosave. The CV is still there after a reload. A live preview shows the new
  CV beside the form, or behind a button on smaller screens.
- **Export:** a single-column PDF with selectable text and full Vietnamese support.

## Setup

Requires Node.js 22 or later.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Both variables are optional:

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Turns on the AI parser. Without it, the app uses the rule-based parser. |
| `GEMINI_MODEL` | Defaults to `gemini-3.5-flash-lite`. |

## Architecture

One Next.js app holds the React interface and the API. There is no database.

```mermaid
flowchart TD
  PDF[PDF file] -->|pdf.js, in the browser| Lines[Text lines with layout]
  Lines -->|POST /api/parse| Choice{AI left on<br/>and a key is set?}
  Choice -->|yes| AI[Gemini, JSON output]
  AI --> Check[Zod schema and<br/>comparison with the PDF]
  Choice -->|no| Rules[Rule-based parser]
  Check -->|failed or unreliable| Rules
  Check --> Missing[Collect unplaced lines]
  Rules --> Missing
  Missing --> Review[Review and edit]
  Review <-->|autosave| Storage[(Local Storage)]
  Review -->|POST /api/export| Out[New PDF]
```

| Path | Contents |
| --- | --- |
| `src/lib/pdf` | Turns positioned PDF text into lines, columns and bullets |
| `src/lib/cv` | CV schema, validation and storage |
| `src/lib/cv/parser` | Both parsers and the comparison with the PDF |
| `src/lib/export` | Content of the new CV and its PDF template |
| `src/app/api` | `parse`, `read-images`, `export` and `health` endpoints |
| `src/components` | The four steps: upload, review, edit, export |

The whole app shares one data model,
[`src/lib/cv/schema.ts`](src/lib/cv/schema.ts).

### How parsing works

1. **Read the layout.** A PDF stores pieces of text with coordinates, not
   paragraphs. The app rebuilds lines, separates two columns, and detects bullets
   and wrapped sentences. Scanned pages have no text, so the app reports them and
   offers to send them to Gemini as images. The lines that come back go through the
   same steps as any other text.
2. **Extract the fields.** Gemini returns JSON in the shape of the schema. The
   rule-based parser finds headings by keyword and by style, then splits entries
   using dates, bullets and emphasis.
3. **Check the AI answer.** Zod checks its shape. When dates or links of the PDF are
   missing, the AI is asked once more with a list of them, and the better answer is
   kept. Then each value is searched for in the PDF, and any that is not there is
   marked for review. If that is more than 30%, the AI answer is discarded and the
   rules are used. The name of an extra section must be a whole line of the PDF, so
   the AI cannot invent one.
4. **Look for lost text.** Lines of the PDF that are missing from the result are
   shown as unclassified. This applies to both parsers.

## Main decisions and trade-offs

| Decision | Why | Cost |
| --- | --- | --- |
| AI parser by default, rules as the fallback | AI copes better with unusual layouts, and the rules made many mistakes on a real CV. They keep the app working without a key or when Gemini fails. | Two parsers to maintain |
| Read the PDF in the browser | Only the text is sent to the server, not the file (scanned pages are the exception), and Vercel's 4.5 MB request limit does not conflict with the 5 MB upload limit | The PDF library is downloaded by the user |
| `gemini-3.5-flash-lite` | Answered in 2–3 seconds. Larger Flash models were overloaded or took over 40 seconds in most trials on the free tier. | A smaller model |
| AI is on, with a way to turn it off | Most users get the better result without a choice to make. Email addresses and phone numbers are removed before sending. | Names and work history go to Google, which may use free-tier content to improve its products. The upload screen names Google Gemini but not this use |
| Ask before reading scanned pages | An image shows everything, including the email address and phone number that are normally removed | One more click, and one more request to Gemini |
| Local Storage | No account, no cost, and no CVs stored on a server | The CV stays in one browser |
| Schema and validation are separate | A CV with a mistyped email can still be shown, saved and fixed | Two sets of rules |
| One text box per list, one item per line | Fast to edit, with few controls on a phone | No formatting inside an item |
| `@react-pdf/renderer` with an embedded font | Real text and correct Vietnamese letters, without running a browser on the server | The font has no emoji. The app warns about these before export. |

### Security

- The Gemini key is only read on the server and is never part of the prompt.
- The AI has no tools. An instruction hidden in a CV can at most change the parsed
  result, which the user reviews.
- Each endpoint allows 10 requests per minute per IP address, or 5 for reading
  images.

## Tests and CI/CD

```bash
npm run lint
npm run typecheck
npm run test:unit
npm run test:integration
npm run build
```

- **Parser:** three fictional CVs (English, Vietnamese, two-column) are compared
  with expected results that were written separately, not produced by the
  parser.
- **Integration:** a sample PDF is read, parsed and exported through the API, then
  the new PDF is parsed again and must give the same CV.
- **No key needed:** Gemini is replaced by a stub.

GitHub Actions runs all five commands on every push and pull request. `main` is
protected, so a failing check blocks the merge. Vercel deploys every merge to
`main`.

## Known limits

- Extra sections are plain lists without their own fields for dates or names, and
  they always come after the six main sections.
- Unclassified text is not exported unless the user moves it. The app says so
  before the export.
- The preview shows the same content as the PDF, but lines and pages can break
  elsewhere.
- Accuracy has only been measured on CVs made for this project. The rule-based
  parser made many mistakes on the one real CV it was tried on.
- Text from scanned pages can contain wrong letters or digits. It cannot be
  compared with the PDF, so the user is asked to check it. At most 4 pages are read.
- If the AI swaps two real values, such as the dates of two jobs, the comparison
  does not notice. Hidden text in a PDF is read like normal text.
- The free tier of Gemini allows 15 requests a minute for the whole app and is
  sometimes overloaded. The app tries up to four times, then uses the rules.
- Request counts are kept in memory per server instance, so the limit is
  approximate.
- Browser checks were run in Edge with local scripts and are not part of CI.

## With more time

1. Measure both parsers on a varied set of anonymised real CVs, and tune the
   heading rules and the 30% limit with the results.
2. Add Playwright tests to CI for the full flow.
3. Check that the values of an entry come from the same part of the PDF, to catch
   swapped dates and employers.
4. Add a second template and DOCX upload.
5. Move request limits to a shared store.
