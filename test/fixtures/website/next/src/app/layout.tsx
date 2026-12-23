import type { Metadata } from 'next';
import '@/styles/global.css';

export const metadata: Metadata = { title: 'Test', description: 'Test page' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
