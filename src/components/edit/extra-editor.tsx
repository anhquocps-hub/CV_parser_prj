"use client";

import { useEffect, useRef, useState } from "react";
import { insertAt, moveItem, removeAt, replaceAt } from "@/lib/cv/list";
import type { ExtraSection } from "@/lib/cv/schema";
import { Button } from "../button";
import { LinesField, TextField } from "./fields";

export function extraTitle(section: ExtraSection): string {
  return section.title.trim() || "Mục chưa đặt tên";
}

/** Edits one section that is not among the six main ones. */
export function ExtraEditor({
  id,
  sections,
  onChange,
  isNew,
}: {
  id: string;
  sections: ExtraSection[];
  onChange: (sections: ExtraSection[]) => void;
  /** Puts the cursor in the name field of a section that was just added. */
  isNew: boolean;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  /** Selector of the element to focus once the list has changed. */
  const nextFocus = useRef<string | null>(isNew ? "input" : null);
  const [removed, setRemoved] = useState<{
    section: ExtraSection;
    index: number;
  } | null>(null);
  const [message, setMessage] = useState("");
  const index = sections.findIndex((section) => section.id === id);
  const section = sections[index];

  // Moving or removing the section takes the focus away from its button.
  useEffect(() => {
    if (!nextFocus.current) return;
    rootRef.current?.querySelector<HTMLElement>(nextFocus.current)?.focus();
    nextFocus.current = null;
  }, [sections]);

  function update(change: Partial<ExtraSection>) {
    onChange(replaceAt(sections, index, { ...section, ...change }));
  }

  function move(step: -1 | 1) {
    const target = index + step;
    // At either end this button turns off, so focus goes to the other one.
    const isAtEnd = target === (step < 0 ? 0 : sections.length - 1);
    const direction = (step < 0) !== isAtEnd ? "up" : "down";
    nextFocus.current = `[data-move="${direction}"]`;
    setMessage(
      `Đã chuyển ${extraTitle(section)} đến vị trí ${target + 1} trong các mục tự thêm.`,
    );
    onChange(moveItem(sections, index, target));
  }

  function remove() {
    nextFocus.current = "[data-undo]";
    setRemoved({ section, index });
    setMessage(`Đã xóa mục ${extraTitle(section)}.`);
    onChange(removeAt(sections, index));
  }

  function undo() {
    if (!removed) return;
    nextFocus.current = "input";
    setRemoved(null);
    setMessage("");
    onChange(insertAt(sections, removed.index, removed.section));
  }

  return (
    <div
      ref={rootRef}
      className="flex flex-col gap-4 rounded-xl border border-slate-300 bg-white p-4 sm:p-5"
    >
      {section && (
        <>
          <TextField
            label="Tên mục"
            help="Ví dụ: Chứng chỉ, Giải thưởng, Hoạt động."
            value={section.title}
            onChange={(title) => update({ title })}
          />
          <LinesField
            label="Nội dung"
            help="Mỗi dòng là một gạch đầu dòng. Mục chưa có nội dung sẽ không có trong PDF."
            items={section.items}
            onChange={(items) => update({ items })}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              data-move="up"
              disabled={index === 0}
              onClick={() => move(-1)}
            >
              ↑ Chuyển lên
            </Button>
            <Button
              variant="secondary"
              data-move="down"
              disabled={index === sections.length - 1}
              onClick={() => move(1)}
            >
              ↓ Chuyển xuống
            </Button>
            <Button
              variant="secondary"
              className="text-red-800!"
              onClick={remove}
            >
              Xóa mục
            </Button>
          </div>
        </>
      )}
      <p role="status" className={section ? "sr-only" : "wrap-anywhere"}>
        {message}
      </p>
      {removed && (
        <Button
          variant="secondary"
          className="self-start"
          data-undo
          onClick={undo}
        >
          Hoàn tác
        </Button>
      )}
    </div>
  );
}
