const STEPS = ["Tải lên", "Xem lại", "Chỉnh sửa", "Xuất PDF"];

/** `current` counts from 0. */
export function StepIndicator({ current }: { current: number }) {
  return (
    <nav aria-label="Các bước">
      <ol className="grid grid-cols-4 gap-2">
        {STEPS.map((label, index) => {
          const isCurrent = index === current;
          const isDone = index < current;
          return (
            <li
              key={label}
              aria-current={isCurrent ? "step" : undefined}
              className={`border-t-4 pt-2 text-sm ${
                isCurrent || isDone ? "border-blue-700" : "border-slate-300"
              } ${isCurrent ? "font-semibold text-blue-800" : "text-slate-600"}`}
            >
              <span className="block text-xs">
                Bước {index + 1}
                {isDone && <span> ✓</span>}
                {isDone && <span className="sr-only"> đã xong</span>}
              </span>
              {label}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
