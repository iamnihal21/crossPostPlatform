import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md";
};

export function Button({ className = "", variant = "primary", size = "md", type = "button", ...props }: ButtonProps) {
  const variants = {
    primary: "bg-brand-600 text-white shadow-sm shadow-black/30 hover:bg-brand-700",
    secondary: "border border-line bg-panel text-secondary hover:bg-canvas",
    ghost: "bg-transparent text-muted hover:bg-raised hover:text-ink",
  };
  const sizes = { sm: "h-9 px-3 text-xs", md: "h-10 px-4 text-sm" };
  return <button type={type} className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`} {...props} />;
}
