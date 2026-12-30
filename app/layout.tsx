import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter/index.css";
import type { ReactNode } from "react";
import "./globals.css";
import "katex/dist/katex.min.css";
import "../dashboard/styles.css";
import "../components/graph.css";
import "../components/export.css";
import "../dashboard/workbench.css";
import "../components/print.css";

export const metadata: Metadata = {
  title: "Open Research IDE",
  description:
    "A local-first, harness-agnostic Scientific Research IDE grounded in peer-reviewed literature, independent review panels, multi-modal validation, and reproducible exports.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, colorScheme: "light dark" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('ori-theme')==='dark')document.documentElement.dataset.theme='dark'}catch{}" }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
