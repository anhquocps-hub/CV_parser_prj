# CV Parser and Editor

[![CI](https://github.com/anhquocps-hub/CV_parser_prj/actions/workflows/ci.yml/badge.svg)](https://github.com/anhquocps-hub/CV_parser_prj/actions/workflows/ci.yml)

A web app that turns a PDF CV into structured sections you can edit and export
as a clean new PDF. Work in progress.

## Setup

Requires Node.js 22 or later.

```bash
npm install
cp .env.example .env.local   # optional: add a Gemini API key
npm run dev
```

Open http://localhost:3000.

## Checks

```bash
npm run lint
npm run typecheck
npm run test:unit
npm run test:integration
npm run build
```
