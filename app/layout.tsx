import type { Metadata } from 'next';
import './globals.css';
import { StoreProvider } from '@/lib/store';
import { SettingsProvider } from '@/lib/settings';
import Topbar from '@/components/ui/Topbar';
import Ticker from '@/components/ui/Ticker';
import Toast from '@/components/ui/Toast';

export const metadata: Metadata = {
  title: 'نظام النتائج الألكتروني — كلية الإمام الكاظم',
  description: 'نظام استعلام النتائج الدراسية لكلية الإمام الكاظم',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;500;600;700;900&display=swap" rel="stylesheet" />
      </head>
      <body>
        <SettingsProvider>
          <StoreProvider>
            <Topbar />
            <Ticker />
            <main>{children}</main>
            <Toast />
          </StoreProvider>
        </SettingsProvider>
      </body>
    </html>
  );
}
