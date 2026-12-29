'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const supabase = createClient();

  const [fullName, setFullName] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    async function fetchUser() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setIsLoggedIn(true);
        const ime = user.user_metadata?.ime || '';
        const prezime = user.user_metadata?.prezime || '';
        setFullName(
          (ime && prezime) ? `${ime} ${prezime}` :
          user.user_metadata?.full_name || user.email?.split('@')[0] || null
        );
        const { data: profile } = await supabase.from('users').select('is_admin').eq('id', user.id).single();
        if (profile?.is_admin) setIsAdmin(true);
      }
    }
    fetchUser();
  }, []);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  const navLinks = [
    { href: '/contests', label: 'Natječaji' },
    ...(isLoggedIn ? [{ href: '/applications', label: 'Moje prijave' }] : []),
    ...(isLoggedIn ? [{ href: '/alerts', label: 'Alarmi' }] : []),
    ...(isLoggedIn ? [{ href: '/subscription', label: 'Pretplata' }] : []),
    ...(isAdmin ? [{ href: '/admin', label: 'Obrada' }] : []),
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link href="/" className="font-extrabold text-blue-600 text-lg tracking-tight">
              Prijavi me na natjecaj
            </Link>
            <nav className="hidden sm:flex items-center gap-1">
              {navLinks.map(link => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-sm font-medium px-3 py-1.5 rounded-lg transition-colors ${
                    pathname.startsWith(link.href)
                      ? 'text-blue-600 bg-blue-50'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            {isLoggedIn ? (
              <>
                <span className="hidden sm:block text-sm font-semibold text-slate-700 bg-slate-100 px-3 py-1.5 rounded-lg">
                  {fullName}
                </span>
                <button
                  onClick={handleLogout}
                  className="text-sm text-slate-500 hover:text-slate-800 font-medium transition-colors"
                >
                  Odjava
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="text-sm font-medium text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors">
                  Prijavi se
                </Link>
                <Link href="/register" className="text-sm font-bold bg-blue-600 text-white px-4 py-1.5 rounded-lg hover:bg-blue-700 transition-colors">
                  Registriraj se
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
