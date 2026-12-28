"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { insertAt, moveItem, removeAt, replaceAt } from "@/lib/cv/list";
import { Button } from "../button";

interface EntryListProps<T extends { id: string }> {
  entries: T[];
  onChange: (entries: T[]) => void;
  /** Names one entry, such as "kinh nghiệm". */
  noun: string;
  titleOf: (entry: T) => string;
  createEntry: (id: string) => T;
  renderFields: (
    entry: T,
    index: number,
    update: (change: Partial<T>) => void,
  ) => ReactNode;
}

export function createId() {
  // crypto.randomUUID is missing on plain HTTP, such as a phone on the LAN.
  return `new-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Cards that can be added, removed, restored and reordered. */
export function EntryList<T extends { id: string }>({
  entries,
  onChange,
  noun,
  titleOf,
  createEntry,
  renderFields,
}: EntryListProps<T>) {
  const rootRef = useRef<HTMLDivElement>(null);
  /** Selector of the element to focus once the list has changed. */
  const nextFocus = useRef<string | null>(null);
  const [removed, setRemoved] = useState<{ entry: T; index: number } | null>(
    null,
  );
  const [message, setMessage] = useState("");

  // Moving or removing a card takes the focus away from its button.
  useEffect(() => {
    if (!nextFocus.current) return;
    rootRef.current?.querySelector<HTMLElement>(nextFocus.current)?.focus();
    nextFocus.current = null;
  }, [entries]);

  const nameOf = (entry: T, index: number) =>
    titleOf(entry).trim() || `${noun} ${index + 1}`;

  function add() {
    const entry = createEntry(createId());
    nextFocus.current = `[data-entry="${entry.id}"] input`;
    setRemoved(null);
    setMessage("");
    onChange([...entries, entry]);
  }

  function remove(index: number) {
    nextFocus.current = "[data-undo]";
    setRemoved({ entry: entries[index], index });
    setMessage(`Đã xóa ${nameOf(entries[index], index)}.`);
    onChange(removeAt(entries, index));
  }

  function undo() {
    if (!removed) return;
    nextFocus.current = `[data-entry="${removed.entry.id}"] input`;
    onChange(insertAt(entries, removed.index, removed.entry));
    setRemoved(null);
    setMessage("");
  }

  function move(index: number, step: -1 | 1) {
    const target = index + step;
    // At either end this button turns off, so focus goes to the other one.
    const isAtEnd = target === (step < 0 ? 0 : entries.length - 1);
    const direction = (step < 0) !== isAtEnd ? "up" : "down";
    nextFocus.current = `[data-entry="${entries[index].id}"] [data-move="${direction}"]`;
    setRemoved(null);
    setMessage(
      `Đã chuyển ${nameOf(entries[index], index)} đến vị trí ${target + 1}.`,
    );
    onChange(moveItem(entries, index, target));
  }

  return (
    <div ref={rootRef} className="flex flex-col gap-4">
      {entries.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-400 p-6 text-center text-slate-700">
          Chưa có {noun} nào.
        </p>
      )}

      {entries.map((entry, index) => {
        const name = nameOf(entry, index);
        return (
          <article
            key={entry.id}
            data-entry={entry.id}
            aria-label={name}
            className="flex flex-col gap-4 rounded-xl border border-slate-300 bg-white p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="min-w-0 font-bold wrap-anywhere">{name}</h4>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  className="px-3!"
                  data-move="up"
                  aria-label={`Chuyển ${name} lên`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  ↑
                </Button>
                <Button
                  variant="secondary"
                  className="px-3!"
                  data-move="down"
                  aria-label={`Chuyển ${name} xuống`}
                  disabled={index === entries.length - 1}
                  onClick={() => move(index, 1)}
                >
                  ↓
                </Button>
                <Button
                  variant="secondary"
                  className="px-3! text-red-800!"
                  aria-label={`Xóa ${name}`}
                  onClick={() => remove(index)}
                >
                  Xóa
                </Button>
              </div>
            </div>
            {renderFields(entry, index, (change) =>
              onChange(replaceAt(entries, index, { ...entry, ...change })),
            )}
          </article>
        );
      })}

      <div className="flex min-h-11 flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={add}>
          + Thêm {noun}
        </Button>
        <p role="status" className={removed ? "wrap-anywhere" : "sr-only"}>
          {message}
        </p>
        {removed && (
          <Button variant="secondary" data-undo onClick={undo}>
            Hoàn tác
          </Button>
        )}
      </div>
    </div>
  );
}
