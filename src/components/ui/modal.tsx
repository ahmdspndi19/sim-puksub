"use client";

import * as React from "react";
import { X } from "lucide-react";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const onCloseRef = React.useRef(onClose);
  const titleId = React.useId();

  React.useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  React.useEffect(() => {
    if (!open) return;

    const prevFocused = document.activeElement as HTMLElement | null;
    const container = containerRef.current;

    // Pindahkan fokus ke elemen interaktif pertama di dalam modal saat pertama kali dibuka
    const focusFirst = () => {
      if (!container) return;
      const bodyNodes = container.querySelectorAll<HTMLElement>(
        `[data-modal-body] input:not([disabled]), [data-modal-body] select:not([disabled]), [data-modal-body] textarea:not([disabled])`
      );
      if (bodyNodes.length > 0) {
        bodyNodes[0].focus();
        return;
      }
      const nodes = container.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (nodes.length > 0) nodes[0].focus();
      else container.focus();
    };
    const raf = requestAnimationFrame(focusFirst);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (e.key === "Tab" && container) {
        const nodes = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
          (el) => el.offsetParent !== null
        );
        if (nodes.length === 0) {
          e.preventDefault();
          return;
        }
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      prevFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current();
      }}
    >
      <div
        ref={containerRef}
        tabIndex={-1}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[#dfe5dc] bg-white p-5 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-xl outline-none sm:rounded-2xl sm:pb-5"
      >
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#e8ede5] pb-3">
          <h2 id={titleId} className="text-lg font-bold text-[#1d2a1a]">
            {title}
          </h2>
          <button
            type="button"
            onClick={() => onCloseRef.current()}
            aria-label="Tutup jendela"
            className="flex shrink-0 items-center justify-center gap-1 rounded-lg px-3 text-[#5b6b56] hover:bg-[#e8ede5]"
          >
            <X className="h-5 w-5" />
            <span>Tutup</span>
          </button>
        </div>
        <div data-modal-body>{children}</div>
      </div>
    </div>
  );
}
