import type { ComponentProps } from "react";

const STYLES = {
  primary:
    "bg-blue-700 text-white hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-600",
  secondary:
    "border border-slate-400 bg-white text-slate-900 hover:bg-slate-100 disabled:text-slate-500",
};

interface ButtonProps extends ComponentProps<"button"> {
  variant?: keyof typeof STYLES;
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-5 py-2 font-semibold disabled:cursor-not-allowed ${STYLES[variant]} ${className}`}
      {...props}
    />
  );
}
