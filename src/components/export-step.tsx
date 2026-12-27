"use client";

import { useEffect, useRef, useState } from "react";
import type { Cv } from "@/lib/cv/schema";
import { validateCv } from "@/lib/cv/validation";
import {
  detectLanguage,
  exportFileName,
  findUnprintable,
  type CvLanguage,
} from "@/lib/export/prepare";
import { Button } from "./button";

const LANGUAGES: Record<CvLanguage, string> = {
  vi: "Tiếng Việt",
  en: "English",
};

type Status = "idle" | "working" | "done" | "failed" | "limited";

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  // Some browsers start the download only after this function has ended.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function ExportStep({ cv, onBack }: { cv: Cv; onBack: () => void }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [language, setLanguage] = useState<CvLanguage>(() =>
    detectLanguage(cv),
  );
  const [status, setStatus] = useState<Status>("idle");
  const errorCount = Object.keys(validateCv(cv)).length;
  const hasUnclassified = cv.unclassified.some((text) => text.trim() !== "");
  const unprintable = findUnprintable(cv);
  const fileName = exportFileName(cv.contact.fullName);

  useEffect(() => titleRef.current?.focus(), []);

  async function handleExport() {
    setStatus("working");
    try {
      const response = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cv, language }),
        signal: AbortSignal.timeout(40_000),
      });
      if (response.status === 429) {
        setStatus("limited");
        return;
      }
      if (!response.ok) throw new Error(`Status ${response.status}`);
      download(await response.blob(), fileName);
      setStatus("done");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div>
        <h2 ref={titleRef} tabIndex={-1} className="text-2xl font-bold">
          Xuất PDF
        </h2>
        <p className="mt-1 text-slate-700">
          CV mới dùng nội dung bạn vừa chỉnh sửa, trình bày một cột.
        </p>
      </div>

      {(errorCount > 0 || hasUnclassified || unprintable.length > 0) && (
        <div className="rounded-xl border border-amber-700 bg-amber-50 p-4 text-amber-950">
          <p className="font-semibold">Nên kiểm tra trước khi xuất</p>
          <ul className="mt-1 list-disc pl-5">
            {errorCount > 0 && (
              <li>
                CV còn {errorCount} chỗ báo lỗi. PDF sẽ giữ nguyên nội dung bạn
                đã nhập.
              </li>
            )}
            {hasUnclassified && (
              <li>Nội dung trong mục Chưa phân loại sẽ không có trong PDF.</li>
            )}
            {unprintable.length > 0 && (
              <li className="wrap-anywhere">
                Các ký tự này sẽ bị bỏ khỏi PDF vì phông chữ không có:{" "}
                {unprintable.slice(0, 20).join(" ")}
              </li>
            )}
          </ul>
        </div>
      )}

      <fieldset className="rounded-xl border border-slate-300 bg-white p-4 sm:p-5">
        <legend className="float-left mb-2 w-full font-semibold">
          Ngôn ngữ của tiêu đề mục
        </legend>
        <div className="clear-both flex flex-wrap gap-x-6">
          {(Object.keys(LANGUAGES) as CvLanguage[]).map((key) => (
            <label
              key={key}
              className="flex min-h-11 cursor-pointer items-center gap-3"
            >
              <input
                type="radio"
                name="language"
                checked={language === key}
                onChange={() => setLanguage(key)}
                className="size-5 accent-blue-700"
              />
              {LANGUAGES[key]}
            </label>
          ))}
        </div>
        <p className="text-sm text-slate-600">
          Nội dung CV được giữ nguyên, không dịch.
        </p>
      </fieldset>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button disabled={status === "working"} onClick={handleExport}>
          {status === "working" ? "Đang tạo PDF…" : "Tải PDF"}
        </Button>
        <Button variant="secondary" onClick={onBack}>
          Quay lại chỉnh sửa
        </Button>
      </div>

      <div role="status" className="min-h-16 wrap-anywhere">
        {status === "done" && (
          <p className="rounded-xl border border-green-800 bg-green-50 p-4 text-green-950">
            Đã tạo tệp “{fileName}”. Hãy mở tệp trong thư mục tải xuống để kiểm
            tra.
          </p>
        )}
        {status === "limited" && (
          <div className="rounded-xl border border-red-700 bg-red-50 p-4 text-red-900">
            <p className="font-semibold">Bạn đã xuất PDF quá nhiều lần.</p>
            <p>Hãy đợi khoảng một phút rồi thử lại.</p>
          </div>
        )}
        {status === "failed" && (
          <div className="rounded-xl border border-red-700 bg-red-50 p-4 text-red-900">
            <p className="font-semibold">Không tạo được PDF.</p>
            <p>CV của bạn vẫn được lưu. Hãy kiểm tra mạng rồi thử lại.</p>
          </div>
        )}
      </div>
    </div>
  );
}
