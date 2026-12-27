"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  checkFile,
  formatFileSize,
  ScannedPagesError,
  UPLOAD_ERRORS,
  UploadError,
  type UploadErrorCode,
} from "@/lib/upload/file-rules";
import {
  parseFile,
  type ParseOptions,
  type ParseStage,
  type UploadResult,
} from "@/lib/upload/parse-file";
import { Button } from "./button";

const STAGE_TEXT: Record<ParseStage, string> = {
  reading: "Đang đọc PDF…",
  scanning: "Gemini đang đọc trang ảnh…",
  analyzing: "Đang chia CV thành các mục…",
};

export function UploadStep({
  onParsed,
  onResume,
}: {
  onParsed: (result: UploadResult) => void;
  /** Set when a saved CV exists. */
  onResume?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [useAi, setUseAi] = useState(true);
  const [stage, setStage] = useState<ParseStage | null>(null);
  const [error, setError] = useState<UploadErrorCode | null>(null);
  const [scan, setScan] = useState<ScannedPagesError | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // A file dropped next to the box would otherwise replace the whole page.
  useEffect(() => {
    const prevent = (event: Event) => event.preventDefault();
    window.addEventListener("dragover", prevent);
    window.addEventListener("drop", prevent);
    return () => {
      window.removeEventListener("dragover", prevent);
      window.removeEventListener("drop", prevent);
    };
  }, []);

  function chooseFile(next: File | undefined) {
    if (!next || stage) return;
    const problem = checkFile(next);
    setError(problem);
    setScan(null);
    setFile(problem ? null : next);
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    setIsDragging(false);
    chooseFile(event.dataTransfer.files[0]);
  }

  async function handleParse(scans: ParseOptions["scans"] = "ask") {
    if (!file) return;
    setError(null);
    setScan(null);
    try {
      onParsed(await parseFile(file, { useAi, scans, onStage: setStage }));
    } catch (cause) {
      if (cause instanceof ScannedPagesError) setScan(cause);
      else setError(cause instanceof UploadError ? cause.code : "network");
      setStage(null);
    }
  }

  return (
    <section aria-labelledby="upload-title" className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div>
        <h2 id="upload-title" className="text-2xl font-bold">
          Tải CV của bạn lên
        </h2>
        <p className="mt-1 text-slate-700">
          Ứng dụng đọc CV, chia thành 6 mục để bạn xem lại và chỉnh sửa.
        </p>
      </div>

      {onResume && (
        <div className="flex flex-col gap-3 rounded-xl border border-blue-700 bg-blue-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p>Bạn có một CV đang chỉnh sửa dở.</p>
          <Button
            variant="secondary"
            disabled={stage !== null}
            onClick={onResume}
          >
            Tiếp tục chỉnh sửa
          </Button>
        </div>
      )}

      <div
        onDragOver={() => setIsDragging(true)}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) {
            setIsDragging(false);
          }
        }}
        onDrop={handleDrop}
        className={`flex min-h-56 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-6 text-center ${
          isDragging ? "border-blue-700 bg-blue-50" : "border-slate-400 bg-white"
        }`}
      >
        {file ? (
          <>
            <p className="max-w-full font-semibold wrap-anywhere">{file.name}</p>
            <p className="text-slate-700">{formatFileSize(file.size)}</p>
          </>
        ) : (
          <>
            <p className="font-semibold">Kéo và thả CV vào đây</p>
            <p className="text-slate-700">Tệp PDF, tối đa 5 MB</p>
          </>
        )}
        <Button
          variant="secondary"
          disabled={stage !== null}
          onClick={() => inputRef.current?.click()}
        >
          {file ? "Chọn tệp khác" : "Chọn tệp"}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(event) => {
            chooseFile(event.target.files?.[0]);
            // Lets the user pick the same file again after an error.
            event.target.value = "";
          }}
        />
      </div>

      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-slate-300 bg-white p-4">
        <input
          type="checkbox"
          checked={useAi}
          disabled={stage !== null}
          onChange={(event) => setUseAi(event.target.checked)}
          aria-describedby="ai-help"
          className="mt-0.5 size-5 shrink-0 accent-blue-700"
        />
        <span>
          <span className="block font-semibold">
            Dùng Google Gemini để phân tích CV
          </span>
          <span id="ai-help" className="mt-1 block text-sm text-slate-700">
            Họ tên và nội dung CV sẽ được gửi cho Google, và Google có thể dùng
            để cải thiện sản phẩm. Email và số điện thoại được bỏ ra trước khi
            gửi. Nếu bỏ chọn, ứng dụng dùng quy tắc có sẵn và dễ xếp sai mục hơn.
          </span>
        </span>
      </label>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Button disabled={!file || stage !== null} onClick={() => handleParse()}>
          {error && file ? "Thử lại" : "Phân tích CV"}
        </Button>
        <p role="status" className="flex min-h-6 items-center gap-2">
          {stage && (
            <>
              <span
                aria-hidden
                className="size-5 animate-spin rounded-full border-2 border-slate-300 border-t-blue-700 motion-reduce:animate-none"
              />
              {STAGE_TEXT[stage]}
            </>
          )}
        </p>
      </div>

      <div role="alert" className="min-h-24">
        {error && (
          <div className="rounded-xl border border-red-700 bg-red-50 p-4 text-red-900">
            <p className="font-semibold">{UPLOAD_ERRORS[error].title}</p>
            <p className="mt-1">{UPLOAD_ERRORS[error].help}</p>
          </div>
        )}
        {scan && (
          <div className="rounded-xl border border-red-700 bg-red-50 p-4 text-red-900">
            <p className="font-semibold">
              {scan.canSkip
                ? `Trang ${scan.pages.join(", ")} là ảnh, không có chữ để đọc.`
                : UPLOAD_ERRORS["no-text"].title}
            </p>
            <p className="mt-1">
              {UPLOAD_ERRORS["no-text"].help} Bạn cũng có thể để Gemini đọc ảnh.
              Khi đó Google nhận toàn bộ trang ảnh, kể cả email và số điện
              thoại.
            </p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <Button onClick={() => handleParse("read")}>
                Đọc ảnh bằng Gemini
              </Button>
              {scan.canSkip && (
                <Button variant="secondary" onClick={() => handleParse("skip")}>
                  Bỏ qua trang ảnh
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
