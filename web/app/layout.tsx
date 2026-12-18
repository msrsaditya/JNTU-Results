import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import "./globals.css";
import AppShell from "@/components/AppShell";
import { MeasureProvider } from "@/components/MeasureProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { getActiveStudentsLite } from "@/lib/queries";
import { safeLoad } from "@/lib/safe";

const archivo = localFont({
  src: "./fonts/archivo-latin.woff2",
  variable: "--font-archivo",
  weight: "100 900",
  style: "normal",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  variable: "--font-mono-jb",
  weight: "400 700",
  style: "normal",
  display: "swap",
});

const THEME_INIT_SCRIPT = `(function(){try{var t=window.localStorage.getItem("jntu-theme");document.documentElement.dataset.theme=t==="light"||t==="dark"?t:"dark";}catch(e){document.documentElement.dataset.theme="dark";}})();`;

export const metadata: Metadata = {
  title: {
    default: "JNTU Dashboard",
    template: "%s · JNTU Dashboard",
  },
  description:
    "Academic results dashboard for the JNTU-GV B.Tech Information Technology R20 cohort: overview, toppers, semesters, subjects, cohorts, and student records.",
  applicationName: "JNTU Dashboard",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#11231e",
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: ReactNode }) {
  const result = safeLoad(getActiveStudentsLite);
  const students = result.ok ? result.data : [];

  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${archivo.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <ThemeProvider>
          <MeasureProvider>
            <AppShell students={students}>{children}</AppShell>
          </MeasureProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
