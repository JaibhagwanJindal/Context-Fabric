import './globals.css';
import { AuthProvider } from '@/components/providers/AuthProvider';

export const metadata = {
  title: 'Context Fabric — Intelligence Needs Context',
  description:
    'Portable, human-owned hierarchical context infrastructure with server-side Context Lock, controlled inheritance, Gemini intelligence, import/export, and owner-approved promotion.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#070b14] text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
