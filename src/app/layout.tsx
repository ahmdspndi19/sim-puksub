import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PupukTani — Sistem Pupuk Subsidi",
  description: "Pengelolaan penebusan, stok, kas, dan laporan pupuk subsidi kelompok tani.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1f4d2e",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-[#f4f6f1] text-[#1d2a1a]">
        {children}
      </body>
    </html>
  );
}
