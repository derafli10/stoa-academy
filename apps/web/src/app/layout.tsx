import type { Metadata } from "next";
import type { ReactNode } from "react";
import { id } from "@/messages/id";
import "./globals.css";

export const metadata: Metadata = {
  title: id.meta.title,
  description: id.meta.description,
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="id">
      <body className="bg-paper font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
