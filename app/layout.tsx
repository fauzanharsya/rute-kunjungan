import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import { AuthSessionProvider } from "@/components/auth/AuthSessionProvider";
import { AuthUiCoordinator } from "@/components/auth/AuthUiCoordinator";
import { PwaInstallPrompt } from "@/components/pwa/PwaInstallPrompt";
import { PwaServiceWorkerRegistration } from "@/components/pwa/PwaServiceWorkerRegistration";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Rute Kunjungan — Optimasi Rute Kunjungan UMKM",
  description:
    "Aplikasi optimasi rute kunjungan untuk UMKM Home Service menggunakan algoritma Ant Colony Optimization.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Rute Kunjungan",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#f6f8f7",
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
          <PwaServiceWorkerRegistration />
          <PwaInstallPrompt />
        </AuthSessionProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
