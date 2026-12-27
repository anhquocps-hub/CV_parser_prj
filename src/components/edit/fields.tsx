"use client";

import { useId, useState, type ReactNode } from "react";
import { formatDate, parseDateInput } from "@/lib/cv/format";
import type { CvErrors } from "@/lib/cv/validation";

const CONTROL =
  "w-full rounded-lg border bg-white px-3 py-2 disabled:bg-slate-100 disabled:text-slate-600";

/**
 * Hides a new error until the user leaves the field, so that "an@" is not
 * reported while the address is still being typed.
 */
function useVisibleError(error: string | undefined) {
  const [focus, setFocus] = useState<{ hadError: boolean } | null>(null);
  return {
    visibleError: focus && !focus.hadError ? undefined : error,
    handlers: {
      onFocus: () => setFocus({ hadError: error !== undefined }),
      onBlur: () => setFocus(null),
    },
  };
}

function Field({
  id,
  label,
  help,
  error,
  children,
}: {
  id: string;
  label: string;
  help?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {help && (
        <p id={`${id}-help`} className="text-sm text-slate-600">
          {help}
        </p>
      )}
      {children}
      {error && (
        <p id={`${id}-error`} className="text-sm font-semibold text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}

/** Connects a control with its help and error text for screen readers. */
function describe(id: string, help?: string, error?: string) {
  const ids = [help && `${id}-help`, error && `${id}-error`].filter(Boolean);
  return {
    id,
    "aria-invalid": error !== undefined,
    "aria-describedby": ids.join(" ") || undefined,
    className: `${CONTROL} ${error ? "border-red-700" : "border-slate-500"}`,
  };
}

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  help?: string;
  type?: "text" | "email" | "tel";
  disabled?: boolean;
}

export function TextField({
  label,
  value,
  onChange,
  error,
  help,
  type = "text",
  disabled,
}: TextFieldProps) {
  const id = useId();
  const { visibleError, handlers } = useVisibleError(error);
  const control = describe(id, help, visibleError);
  return (
    <Field id={id} label={label} help={help} error={visibleError}>
      <input
        {...control}
        {...handlers}
        type={type}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className={`min-h-11 ${control.className}`}
      />
    </Field>
  );
}

export function TextArea({
  label,
  value,
  onChange,
  error,
  help,
}: Omit<TextFieldProps, "type" | "disabled">) {
  const id = useId();
  const { visibleError, handlers } = useVisibleError(error);
  const control = describe(id, help, visibleError);
  return (
    <Field id={id} label={label} help={help} error={visibleError}>
      <textarea
        {...control}
        {...handlers}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`field-sizing-content min-h-28 ${control.className}`}
      />
    </Field>
  );
}

/** Edits a list of short texts, one per line. */
export function LinesField({
  items,
  onChange,
  path,
  errors = {},
  ...props
}: {
  label: string;
  help: string;
  items: string[];
  onChange: (items: string[]) => void;
  /** Where the items are in the CV, to find their errors. */
  path?: string;
  errors?: CvErrors;
}) {
  const problems = items.flatMap((_, index) => {
    const message = errors[`${path}.${index}`];
    return message ? [`Dòng ${index + 1}: ${message}`] : [];
  });
  return (
    <TextArea
      {...props}
      value={items.join("\n")}
      onChange={(text) => onChange(text === "" ? [] : text.split("\n"))}
      error={problems.length > 0 ? problems.join(" ") : undefined}
    />
  );
}

interface DateRange {
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

export function DateRangeFields({
  value,
  onChange,
  path,
  errors,
  currentLabel,
}: {
  value: DateRange;
  onChange: (change: Partial<DateRange>) => void;
  path: string;
  errors: CvErrors;
  currentLabel: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Bắt đầu"
          help="Ví dụ: 06/2024 hoặc 2024"
          value={formatDate(value.startDate)}
          onChange={(text) => onChange({ startDate: parseDateInput(text) })}
          error={errors[`${path}.startDate`]}
        />
        <TextField
          label="Kết thúc"
          help={value.isCurrent ? "Hiện tại" : "Ví dụ: 12/2025 hoặc 2025"}
          value={formatDate(value.endDate)}
          onChange={(text) => onChange({ endDate: parseDateInput(text) })}
          error={errors[`${path}.endDate`]}
          disabled={value.isCurrent}
        />
      </div>
      <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={value.isCurrent}
          onChange={(event) =>
            onChange(
              event.target.checked
                ? { isCurrent: true, endDate: "" }
                : { isCurrent: false },
            )
          }
          className="size-5 accent-blue-700"
        />
        {currentLabel}
      </label>
    </div>
  );
}
