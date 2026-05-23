import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SECURE X | 3D Behavioral Cybersecurity Hub",
  description: "State-of-the-art interactive 3D cybersecurity console with real-time biometric verification, privacy controls, behavioral biometrics telemetry, and pre-transaction risk interception.",
  keywords: ["cybersecurity", "3D dashboard", "biometrics", "telemetry", "risk scoring", "fraud detection"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;700;800&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
