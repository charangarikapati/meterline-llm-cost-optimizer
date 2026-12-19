import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Meterline LLM Cost Optimizer",
  description: "Scaffold for the Meterline LLM cost optimizer.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white text-neutral-900 antialiased">
        {children}
      </body>
    </html>
  );
}
