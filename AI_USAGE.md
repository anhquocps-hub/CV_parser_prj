# AI usage

## Tools

| Tool | Used for |
| --- | --- |
| Claude Code | The only AI tool used to build the project: planning, code, tests, debugging, CI, pull requests and documentation |
| Google Gemini API | Not a development tool. The app calls it to parse CVs unless the user turns it off. |

Claude Code wrote most of the code and text in this repository, including this
file. Its commits carry a `Co-Authored-By` line.

## How the work was split

I set the requirements and the order of the phases, tested the app, asked for
explanations and changes, and decided when each pull request was merged. Claude
Code proposed designs, wrote the code and tests, and ran the checks.

After the initial setup, every change went through a pull request, and CI had to
pass before the merge.

## AI output that was corrected or rejected

### Projects were merged into education

I tested the rule-based parser and saw projects listed under education, although
all tests passed. The generated code only knew a fixed list of headings, so an
unknown one such as "Notable Projects" was read as part of the section above it.
I reported this, and headings are now also recognised by their style, with new
tests for this case
([95b1d26](https://github.com/anhquocps-hub/CV_parser_prj/commit/95b1d26)).

**Lesson:** the sample CVs came from the same tool as the parser, so they shared
its assumptions.

### The first model was replaced

Claude Code first suggested `gemini-3.8-flash`, based on its documentation. In
trials on the free tier it was overloaded or took more than 40 seconds most of the
time. It was replaced by `gemini-3.5-flash-lite`, which answered in 2–3 seconds
and returned the expected result for all three sample CVs
([3cf3cf7](https://github.com/anhquocps-hub/CV_parser_prj/commit/3cf3cf7)).

### The check for invented values was too weak

The first version compared only the year of a date and ignored spaces. If the AI
changed 06/2024 to 09/2024, or if "IT" appeared only inside "university", nothing
was reported. After going through this logic I asked for it to be fixed. Dates are
now compared with their month and text by whole words
([6cc4464](https://github.com/anhquocps-hub/CV_parser_prj/commit/6cc4464)).

### A prompt injection filter was rejected

The first protection removed `<cv>` tags from the CV text, but `<<cv>/cv>` left a
working tag behind. The next suggestion, removing every `<` and `>`, would have
changed real content such as "< 100ms". Both were dropped. The CV is now wrapped in
a tag with a random name for each request
([b04c85d](https://github.com/anhquocps-hub/CV_parser_prj/commit/b04c85d)).

## AI inside the app

Gemini's answer is not trusted. It is checked against a Zod schema and compared
with the PDF, the user reviews it, and the rule-based parser takes over when it
fails. The prompt is in
[`ai-parser.ts`](src/lib/cv/parser/ai-parser.ts), and the checks are in
[`source-check.ts`](src/lib/cv/parser/source-check.ts).
