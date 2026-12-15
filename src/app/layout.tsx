import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata = { title: "Ajaia Docs" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,400;0,500;0,600;1,400&display=swap"
        />
      </head>
      <body>
        <div className="topbar">
          <Link href="/">Ajaia Docs</Link>
          <span>Demo: sign-in is simulated</span>
        </div>
        {children}
      </body>
    </html>
  );
}
