import type { Metadata } from "next";
import { Roboto, Rethink_Sans, Nunito, Outfit, Baloo_2, Playfair_Display } from "next/font/google";
import "./globals.css";
import { RoleProvider } from "@/context/RoleContext"; // Import RoleProvider
import { ThemeProvider } from "@/context/ThemeContext";
import AuthProvider from "@/components/providers/AuthProvider";

const roboto = Roboto({
  weight: ['400', '500', '700'],
  subsets: ["latin"],
  variable: "--font-text-font",
});

const rethinkSans = Rethink_Sans({
  weight: ['400', '500', '700'],
  subsets: ["latin"],
  variable: "--font-title-font",
});

const nunito = Nunito({
  weight: ['400', '500', '700'],
  subsets: ["latin"],
  variable: "--font-title-font-two",
});

const outfit = Outfit({
  weight: ['400', '500', '700'],
  subsets: ["latin"],
  variable: "--font-title-font-three",
});

const baloo2 = Baloo_2({
  weight: ['400', '500', '700'],
  subsets: ["latin"],
  variable: "--font-title-font-four",
});

const playfairDisplay = Playfair_Display({
  weight: ['400', '500', '700'],
  subsets: ["latin"],
  variable: "--font-title-font-five",
});

export const metadata: Metadata = {
  title: "Keuangan Keluarga App",
  description: "Aplikasi Pencatat Keuangan Keluarga via Telegram Bot & Web Dashboard",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const fontClassName = [
    roboto.variable,
    rethinkSans.variable,
    nunito.variable,
    outfit.variable,
    baloo2.variable,
    playfairDisplay.variable,
    'h-full',
    'antialiased',
  ].join(' ');

  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={fontClassName}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('nexmart-theme');var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <AuthProvider>
            <RoleProvider> {/* Bungkus children dengan RoleProvider */}
              {children}
            </RoleProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
