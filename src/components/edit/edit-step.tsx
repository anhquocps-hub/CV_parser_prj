"use client";

import { useEffect, useRef, useState } from "react";
import type { Cv } from "@/lib/cv/schema";
import { validateCv } from "@/lib/cv/validation";
import { Button } from "../button";
import { CvPreview } from "./cv-preview";
import { createId } from "./entry-list";
import { extraTitle } from "./extra-editor";
import {
  SECTION_TITLES,
  SectionEditor,
  type SectionKey,
} from "./section-editors";
import { useAutosave, type SaveStatus } from "./use-autosave";

const STATUS: Record<SaveStatus, { text: string; style: string }> = {
  saving: { text: "Đang lưu…", style: "text-slate-700" },
  saved: { text: "✓ Đã lưu", style: "text-green-800" },
  failed: {
    text: "Chưa lưu được. Trình duyệt chặn hoặc hết bộ nhớ.",
    style: "text-red-800",
  },
};

export function EditStep({
  cv,
  onChange,
  onRestart,
  onExport,
}: {
  cv: Cv;
  onChange: (cv: Cv) => void;
  onRestart: () => void;
  onExport: () => void;
}) {
  const [section, setSection] = useState<SectionKey>("contact");
  const [newSection, setNewSection] = useState<SectionKey | null>(null);
  /** Only matters below 1280 px. Wider screens show the form and the preview. */
  const [showPreview, setShowPreview] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const sectionTitleRef = useRef<HTMLHeadingElement>(null);
  const status = STATUS[useAutosave(cv)];
  const errors = validateCv(cv);

  useEffect(() => titleRef.current?.focus(), []);

  const { unclassified, ...mainTitles } = SECTION_TITLES;
  const menu = [
    ...Object.entries(mainTitles),
    ...cv.extra.map((extra) => [`extra-${extra.id}`, extraTitle(extra)]),
  ] as [SectionKey, string][];
  if (section === "unclassified" || cv.unclassified.length > 0) {
    menu.push(["unclassified", unclassified]);
  }
  const sectionTitle = menu.find(([key]) => key === section)?.[1];
  const countErrors = (key: SectionKey) =>
    Object.keys(errors).filter((path) => path.startsWith(`${key}.`)).length;

  function openSection(key: SectionKey) {
    setSection(key);
    setNewSection(null);
    // On a phone the editor is below the list, so bring it into view.
    sectionTitleRef.current?.focus();
  }

  function addSection() {
    const id = createId();
    onChange({ ...cv, extra: [...cv.extra, { id, title: "", items: [] }] });
    setSection(`extra-${id}`);
    setNewSection(`extra-${id}`);
  }

  const formStyle = showPreview ? "hidden xl:block" : "";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 ref={titleRef} tabIndex={-1} className="text-2xl font-bold">
            Chỉnh sửa CV
          </h2>
          <p className="mt-1 text-slate-700">
            CV được tự lưu trên trình duyệt này.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
          <Button
            variant="secondary"
            className="xl:hidden"
            onClick={() => setShowPreview(!showPreview)}
          >
            {showPreview ? "Sửa tiếp" : "Xem trước"}
          </Button>
          <Button variant="secondary" onClick={onRestart}>
            Tải CV khác
          </Button>
          <Button onClick={onExport}>Xuất PDF</Button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[13rem_minmax(0,1fr)_28rem]">
        <nav aria-label="Các mục của CV" className={formStyle}>
          <ul className="grid grid-cols-2 gap-2 md:sticky md:top-4 md:grid-cols-1">
            {menu.map(([key, title]) => {
              const count = countErrors(key);
              return (
                <li key={key}>
                  <button
                    type="button"
                    aria-current={key === section ? "true" : undefined}
                    onClick={() => openSection(key)}
                    className={`flex h-full min-h-11 w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left ${
                      key === section
                        ? "border-blue-700 bg-blue-50 font-semibold text-blue-900"
                        : "border-slate-300 bg-white hover:bg-slate-100"
                    }`}
                  >
                    <span className="min-w-0 wrap-anywhere">{title}</span>
                    {count > 0 && (
                      <span className="shrink-0 rounded-full bg-red-800 px-2 text-sm font-semibold text-white">
                        {count}
                        <span className="sr-only"> lỗi</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
            <li>
              <Button
                variant="secondary"
                className="h-full w-full px-3!"
                onClick={addSection}
              >
                + Thêm mục
              </Button>
            </li>
          </ul>
        </nav>

        <section
          aria-labelledby="section-title"
          className={`min-w-0 ${formStyle}`}
        >
          <div className="sticky top-0 z-10 mb-3 flex min-h-12 flex-wrap items-center justify-between gap-x-4 bg-slate-50 py-2">
            <h3
              id="section-title"
              ref={sectionTitleRef}
              tabIndex={-1}
              className="min-w-0 text-xl font-bold wrap-anywhere"
            >
              {sectionTitle ?? "Mục đã xóa"}
            </h3>
            <p role="status" className={`font-semibold ${status.style}`}>
              {status.text}
            </p>
          </div>
          <SectionEditor
            key={section}
            section={section}
            cv={cv}
            onChange={onChange}
            errors={errors}
            isNew={section === newSection}
          />
        </section>

        <div
          className={
            showPreview ? "min-w-0 md:col-span-2 xl:col-span-1" : "hidden xl:block"
          }
        >
          <CvPreview cv={cv} section={section} />
        </div>
      </div>
    </div>
  );
}
