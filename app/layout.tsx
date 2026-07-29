import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Polza — компании',
  description: 'Справочник компаний из внутренней выгрузки',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
