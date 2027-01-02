"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export const PasswordInput = React.forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">
>(({ className, ...props }, ref) => {
  const [show, setShow] = React.useState(false);

  return (
    <div className="relative">
      <Input
        ref={ref}
        type={show ? "text" : "password"}
        className={cn("pr-32", className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "Sembunyikan password" : "Lihat password"}
        aria-pressed={show}
        className="absolute inset-y-0 right-0 flex w-28 items-center justify-center gap-1 rounded-r-lg text-[#5b6b56] hover:text-[#1f4d2e] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1f4d2e]"
      >
        {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        <span aria-hidden>{show ? "Tutup" : "Lihat"}</span>
      </button>
    </div>
  );
});
PasswordInput.displayName = "PasswordInput";
