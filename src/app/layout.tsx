import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GROK // Vintage Analog AI",
  description:
    "Vintage Analog & Retro Film AI chatbot with voice mode and Bring Your Own Key (BYOK).",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="light h-full antialiased" suppressHydrationWarning>
      <body
        className="min-h-full flex flex-col overflow-hidden selection:bg-[#D4A574] selection:text-[#4E342E]"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
