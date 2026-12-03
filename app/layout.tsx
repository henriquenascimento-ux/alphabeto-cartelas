import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://cartelas-fabrijet.alphabeto-4242.chatgpt.site"),
  title: "ALPHABETO",
  description:
    "Cartelas de cores, identificação por imagem e câmera, fichas técnicas e biblioteca de criação da Alphabeto.",
  openGraph: {
    title: "ALPHABETO",
    description:
      "Cartelas de cores, identificação por imagem e câmera, fichas técnicas e biblioteca de criação da Alphabeto.",
    siteName: "Alphabeto",
    type: "website",
    locale: "pt_BR",
    url: "/",
    images: [{
      url: "/og-alphabeto-20261113.jpg",
      width: 1200,
      height: 630,
      type: "image/jpeg",
      alt: "Alphabeto: cenário artesanal da fábrica, novelo e mascote no foguete.",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ALPHABETO",
    description:
      "Cartelas de cores, identificação por imagem e câmera, fichas técnicas e biblioteca de criação da Alphabeto.",
    images: [{
      url: "/og-alphabeto-20261113.jpg",
      alt: "Alphabeto: cenário artesanal da fábrica, novelo e mascote no foguete.",
    }],
  },
  icons: {
    icon: [{ url: "/favicon.png?v=20261020-transparent", type: "image/png", sizes: "2048x2048" }],
    shortcut: "/favicon.png?v=20261020-transparent",
    apple: [{ url: "/apple-touch-icon.png?v=20261020-transparent", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0E151A",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
