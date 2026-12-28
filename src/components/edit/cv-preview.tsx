"use client";

import { useEffect, useRef } from "react";
import type { Cv } from "@/lib/cv/schema";
import { buildLayout, type LayoutEntry } from "@/lib/export/layout";
import { detectLanguage } from "@/lib/export/prepare";
import type { SectionKey } from "./section-editors";

function Bullets({ texts }: { texts: string[] }) {
  if (texts.length === 0) return null;
  return (
    <ul className="list-disc pl-[1.2em]">
      {texts.map((text, index) => (
        <li key={index}>{text}</li>
      ))}
    </ul>
  );
}

function Entry({ title, dates, subtitle, link, bullets }: LayoutEntry) {
  return (
    <div className="mb-[0.8em]">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:gap-4">
        <p className="min-w-0 font-bold">{title}</p>
        {dates !== "" && (
          <p className="shrink-0 text-slate-600 sm:max-w-1/2">{dates}</p>
        )}
      </div>
      {subtitle !== "" && <p>{subtitle}</p>}
      {link !== "" && <p className="text-blue-700">{link}</p>}
      <Bullets texts={bullets} />
    </div>
  );
}

/**
 * Shows the new CV while it is edited. Sizes in `em` follow the PDF template,
 * but the text is larger, so lines and pages can break elsewhere.
 */
export function CvPreview({ cv, section }: { cv: Cv; section: SectionKey }) {
  const pageRef = useRef<HTMLDivElement>(null);
  const language = detectLanguage(cv);
  const { name, details, links, sections } = buildLayout(cv, language);
  const isShown = sections.some(({ key }) => key === section);
  const isEmpty = !name && !details && links.length === 0 && !sections.length;

  // Brings the part being edited into view, also when it gets its first text.
  // Contact details are at the top.
  useEffect(() => {
    const page = pageRef.current;
    const target = page?.querySelector<HTMLElement>(
      `[data-section="${CSS.escape(section)}"]`,
    );
    page?.scrollTo({ top: target ? target.offsetTop - 16 : 0 });
  }, [section, isShown]);

  return (
    <section aria-labelledby="preview-title" className="xl:sticky xl:top-4">
      <h3 id="preview-title" className="text-xl font-bold">
        Xem trước
      </h3>
      <p className="mt-1 mb-3 text-sm text-slate-600">
        Nội dung giống tệp PDF. Vị trí xuống dòng và ngắt trang có thể khác.
      </p>
      {/* Focusable, so that the keyboard can scroll it. */}
      <div
        ref={pageRef}
        tabIndex={0}
        role="group"
        aria-label="Trang CV"
        className="relative rounded-sm border border-slate-300 bg-white p-5 text-sm leading-normal wrap-anywhere whitespace-pre-line text-slate-800 shadow-sm sm:p-8 xl:max-h-[calc(100vh-7.5rem)] xl:overflow-y-auto xl:p-6 xl:text-[0.8125rem]"
      >
        {isEmpty && (
          <p className="py-10 text-center text-slate-700">
            CV chưa có nội dung. Hãy điền biểu mẫu để xem trước.
          </p>
        )}
        {/* The space below lets the last sections scroll up into view. */}
        <div lang={language} className="xl:pb-[60vh]">
          {name !== "" && (
            <p className="text-[1.8em] leading-tight font-bold text-slate-900">
              {name}
            </p>
          )}
          {details !== "" && <p className="mt-1">{details}</p>}
          {links.map((url, index) => (
            <p key={index} className="text-blue-700">
              {url}
            </p>
          ))}
          {sections.map(({ key, title, text, entries, groups, items }) => (
            <div key={key} data-section={key} className="mt-[1.4em]">
              <h4 className="mb-[0.5em] border-b border-slate-400 text-[1.3em] font-bold text-blue-800">
                {title}
              </h4>
              {text !== "" && <p>{text}</p>}
              {entries.map((entry) => (
                <Entry key={entry.id} {...entry} />
              ))}
              {groups.map((group) => (
                <p key={group.id}>
                  {group.category !== "" && <b>{group.category}: </b>}
                  {group.items.join(", ")}
                </p>
              ))}
              <Bullets texts={items} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
