import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary: "bg-[#1f4d2e] text-white hover:bg-[#173b23] disabled:bg-[#7f9685]",
      secondary: "bg-[#3f7a4c] text-white hover:bg-[#32633c] disabled:bg-[#8fb096]",
      outline: "border border-[#b9c4b3] bg-white text-[#1d2a1a] hover:bg-[#eef2ea]",
      danger: "bg-[#a12622] text-white hover:bg-[#851f1b] disabled:bg-[#c88a87]",
      ghost: "bg-transparent text-[#1d2a1a] hover:bg-[#e8ede5]",
    };
    const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "min-h-[44px] md:min-h-[40px] px-3 text-sm",
      md: "min-h-[48px] md:min-h-[44px] px-4 text-sm font-medium",
      lg: "min-h-[52px] px-6 text-base font-semibold",
    };

    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f4d2e] disabled:cursor-not-allowed",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "min-h-[48px] md:min-h-[44px] w-full rounded-lg border border-[#b9c4b3] bg-white px-3 text-base md:text-sm text-[#1d2a1a] placeholder:text-[#7c8a77] focus:border-[#1f4d2e] focus:outline-none focus:ring-2 focus:ring-[#3f7a4c]/30 disabled:bg-[#eef2ea]",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "min-h-[48px] md:min-h-[44px] w-full rounded-lg border border-[#b9c4b3] bg-white px-3 text-base md:text-sm text-[#1d2a1a] focus:border-[#1f4d2e] focus:outline-none focus:ring-2 focus:ring-[#3f7a4c]/30 disabled:bg-[#eef2ea]",
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "min-h-[88px] w-full rounded-lg border border-[#b9c4b3] bg-white p-3 text-base md:text-sm text-[#1d2a1a] placeholder:text-[#7c8a77] focus:border-[#1f4d2e] focus:outline-none focus:ring-2 focus:ring-[#3f7a4c]/30 disabled:bg-[#eef2ea]",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-[#dfe5dc] bg-white p-4 shadow-xs",
        className
      )}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  variant = "default",
  className,
}: {
  children: React.ReactNode;
  variant?: "default" | "success" | "warning" | "danger" | "info";
  className?: string;
}) {
  const styles = {
    default: "bg-[#e8ede5] text-[#1d2a1a]",
    success: "bg-[#dcfce7] text-[#166534]",
    warning: "bg-[#fef3c7] text-[#92400e]",
    danger: "bg-[#fee2e2] text-[#991b1b]",
    info: "bg-[#dbeafe] text-[#1e40af]",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Label({
  children,
  htmlFor,
  className,
}: {
  children: React.ReactNode;
  htmlFor?: string;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn("mb-1 block text-sm font-medium text-[#374632]", className)}
    >
      {children}
    </label>
  );
}
