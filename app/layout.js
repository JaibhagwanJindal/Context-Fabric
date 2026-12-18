import './globals.css';
import { AuthProvider } from '@/components/providers/AuthProvider';

export const metadata = {
  title: 'Context Fabric — Human-Owned AI Context Infrastructure',
  description:
    'Portable, hierarchical context infrastructure with server-side Context Lock, controlled inheritance, Gemini intelligence, and owner-approved promotion.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
