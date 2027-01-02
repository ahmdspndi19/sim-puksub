import { cn } from "@/lib/utils";

/* Logo hiasan: nama aplikasi selalu tertulis di sebelahnya. */
export function Logo({ className }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/icon.svg" alt="" className={cn("h-11 w-11 shrink-0 rounded-xl", className)} />;
}
