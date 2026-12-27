"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { formatDateRange } from "@/lib/cv/format";
import type { UploadResult } from "@/lib/upload/parse-file";
import { Button } from "./button";

function Section({
  title,
  isEmpty,
  children,
}: {
  title: ReactNode;
  isEmpty: boolean;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-300 bg-white p-4 sm:p-6">
      <h3 className="mb-3 text-lg font-bold">{title}</h3>
      {isEmpty ? (
        <p className="text-slate-600">Không tìm thấy trong CV.</p>
      ) : (
        <div className="flex flex-col gap-5">{children}</div>
      )}
    </section>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-amber-700 bg-amber-50 p-4 text-amber-950">
      {children}
    </p>
  );
}

export function ReviewStep({
  result,
  replacesSavedCv,
  onEdit,
  onRestart,
}: {
  result: UploadResult;
  replacesSavedCv: boolean;
  onEdit: () => void;
  onRestart: () => void;
}) {
  const { cv, source, aiFailed, needsReview, imagePages, skippedPages } = result;
  const { contact } = cv;
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Tells keyboard and screen reader users that the step has changed.
  useEffect(() => titleRef.current?.focus(), []);

  /** Shows a value, marked when it was not found in the PDF. */
  function value(path: string, text = "") {
    if (!needsReview.includes(path)) return text;
    return (
      <mark className="rounded bg-amber-200 px-1 text-amber-950">
        {text}
        <span className="text-sm font-semibold"> (cần kiểm tra)</span>
      </mark>
    );
  }

  /** The dates share one text, so one doubtful date marks the whole range. */
  function dates(path: string, range: Parameters<typeof formatDateRange>[0]) {
    const doubtful = [`${path}.startDate`, `${path}.endDate`].find((date) =>
      needsReview.includes(date),
    );
    const text = formatDateRange(range);
    return text && <p className="text-slate-600">{value(doubtful ?? "", text)}</p>;
  }

  function list(path: string, items: string[]) {
    return (
      items.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {items.map((item, index) => (
            <li key={index}>{value(`${path}.${index}`, item)}</li>
          ))}
        </ul>
      )
    );
  }

  const contactRows = [
    ["fullName", "Họ tên"],
    ["email", "Email"],
    ["phone", "Điện thoại"],
    ["location", "Địa chỉ"],
  ] as const;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 wrap-anywhere">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 ref={titleRef} tabIndex={-1} className="text-2xl font-bold">
            Xem lại kết quả
          </h2>
          <p className="mt-1 text-slate-700">
            {source === "ai"
              ? "Phân tích bằng Google Gemini."
              : "Phân tích bằng quy tắc có sẵn."}{" "}
            Hãy so với CV gốc, rồi sửa những chỗ chưa đúng ở bước
            tiếp theo.
          </p>
        </div>
        <Button variant="secondary" onClick={onRestart} className="shrink-0">
          Tải CV khác
        </Button>
      </div>

      {imagePages.length > 0 && (
        <Notice>
          Trang {imagePages.join(", ")} được Gemini đọc từ ảnh nên có thể sai
          chữ hoặc số. Hãy so kỹ với CV gốc.
        </Notice>
      )}
      {skippedPages.length > 0 && (
        <Notice>
          Trang {skippedPages.join(", ")} là ảnh và đã được bỏ qua, nên kết quả
          thiếu nội dung của trang này.
        </Notice>
      )}
      {aiFailed && (
        <Notice>
          Không dùng được kết quả của Gemini, nên CV được phân tích bằng quy
          tắc có sẵn và có thể sai nhiều hơn. Bạn có thể đợi vài phút rồi tải
          CV lên lại.
        </Notice>
      )}
      {needsReview.length > 0 && (
        <Notice>
          Có {needsReview.length} thông tin không khớp với chữ trong PDF. Hãy
          kiểm tra các chỗ được đánh dấu.
        </Notice>
      )}

      <Section
        title="Thông tin liên hệ"
        isEmpty={
          contactRows.every(([key]) => !contact[key]) &&
          contact.links.length === 0
        }
      >
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[8rem_1fr]">
          {contactRows.map(([key, label]) => (
            <div key={key} className="sm:contents">
              <dt className="text-slate-600">{label}</dt>
              <dd className="min-w-0">
                {contact[key] ? (
                  value(`contact.${key}`, contact[key])
                ) : (
                  <span className="text-slate-600">Không tìm thấy</span>
                )}
              </dd>
            </div>
          ))}
          {contact.links.length > 0 && (
            <div className="sm:contents">
              <dt className="text-slate-600">Liên kết</dt>
              <dd className="min-w-0">
                {contact.links.map((link, index) => (
                  <p key={index}>{value(`contact.links.${index}`, link)}</p>
                ))}
              </dd>
            </div>
          )}
        </dl>
      </Section>

      <Section title="Giới thiệu" isEmpty={!cv.summary}>
        <p className="whitespace-pre-line">{value("summary", cv.summary)}</p>
      </Section>

      <Section title="Kinh nghiệm" isEmpty={cv.experience.length === 0}>
        {cv.experience.map((job, index) => {
          const path = `experience.${index}`;
          return (
            <div key={job.id}>
              <h4 className="font-semibold">
                {value(`${path}.title`, job.title) || "Chưa rõ chức danh"}
              </h4>
              <p>{value(`${path}.company`, job.company)}</p>
              <p>{value(`${path}.location`, job.location)}</p>
              {dates(path, job)}
              {list(`${path}.bullets`, job.bullets)}
            </div>
          );
        })}
      </Section>

      <Section title="Học vấn" isEmpty={cv.education.length === 0}>
        {cv.education.map((school, index) => {
          const path = `education.${index}`;
          return (
            <div key={school.id}>
              <h4 className="font-semibold">
                {value(`${path}.school`, school.school) || "Chưa rõ trường"}
              </h4>
              <p>{value(`${path}.degree`, school.degree)}</p>
              {dates(path, school)}
              {list(`${path}.details`, school.details)}
            </div>
          );
        })}
      </Section>

      <Section title="Kỹ năng" isEmpty={cv.skills.length === 0}>
        {cv.skills.map((group, index) => (
          <div key={group.id}>
            {group.category && (
              <h4 className="font-semibold">
                {value(`skills.${index}.category`, group.category)}
              </h4>
            )}
            {list(`skills.${index}.items`, group.items)}
          </div>
        ))}
      </Section>

      <Section title="Dự án" isEmpty={cv.projects.length === 0}>
        {cv.projects.map((project, index) => {
          const path = `projects.${index}`;
          return (
            <div key={project.id}>
              <h4 className="font-semibold">
                {value(`${path}.name`, project.name) || "Chưa rõ tên dự án"}
              </h4>
              <p>{value(`${path}.role`, project.role)}</p>
              <p>{value(`${path}.link`, project.link)}</p>
              {dates(path, project)}
              {list(`${path}.bullets`, project.bullets)}
            </div>
          );
        })}
      </Section>

      {cv.extra.map(({ id, title, items }, index) => (
        <Section
          key={id}
          title={value(`extra.${index}.title`, title) || "Mục khác"}
          isEmpty={false}
        >
          {list(`extra.${index}.items`, items)}
        </Section>
      ))}

      {cv.unclassified.length > 0 && (
        <Section title="Chưa phân loại" isEmpty={false}>
          <div>
            <p className="text-slate-700">
              Ứng dụng chưa biết xếp các dòng này vào mục nào.
            </p>
            {list("unclassified", cv.unclassified)}
          </div>
        </Section>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button onClick={onEdit}>Chỉnh sửa CV này</Button>
        {replacesSavedCv && (
          <p className="text-slate-700">
            CV này sẽ thay CV bạn đang chỉnh sửa dở.
          </p>
        )}
      </div>
    </div>
  );
}
