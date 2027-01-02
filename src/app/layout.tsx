import type { Metadata, Viewport } from "next";
import "./globals.css";
import { IDENTITAS } from "@/lib/identitas";

export const metadata: Metadata = {
  title: `${IDENTITAS.nama} | ${IDENTITAS.kelompok}`,
  description: IDENTITAS.deskripsi,
  applicationName: IDENTITAS.nama,
  appleWebApp: { capable: true, title: IDENTITAS.kelompokRingkas },
  icons: { icon: "/icon.svg", apple: "/apple-touch-icon.png" },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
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
