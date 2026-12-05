import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gudangku — Manajemen Inventaris",
  description: "Dashboard manajemen inventaris dan karyawan Gudangku.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
