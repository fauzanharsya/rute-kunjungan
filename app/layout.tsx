import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AuthSessionProvider } from "@/components/auth/AuthSessionProvider";
import { AuthUiCoordinator } from "@/components/auth/AuthUiCoordinator";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RuteKunjungan — Optimasi Rute Kunjungan UMKM",
  description:
    "Aplikasi optimasi rute kunjungan untuk UMKM Home Service menggunakan algoritma Ant Colony Optimization.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#006a35",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={plusJakarta.variable}>
      <body className="font-sans antialiased">
        <AuthSessionProvider>
          <AuthUiCoordinator />
          {children}
        </AuthSessionProvider>
      </body>
    </html>
  );
}
