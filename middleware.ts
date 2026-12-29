import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: Array<{ name: string; value: string; options?: Record<string, unknown> }>) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Osvježi sesiju — mora biti auth.getUser(), ne getSession()
  const { data: { user } } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // Zaštiti samo privatne rute — preusmjeri neautentificirane na /login.
  // Pregled natječaja (/contests i /contests/[id]) je JAVAN radi SEO-a i dijeljenja;
  // gate-a se samo korak prijave (/contests/[id]/apply) i osobne rute.
  const isProtected =
    (pathname.startsWith('/contests') && pathname.endsWith('/apply')) ||
    pathname.startsWith('/applications') ||
    pathname.startsWith('/alerts') ||
    pathname.startsWith('/subscription') ||
    pathname.startsWith('/profile');

  if (isProtected && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/contests/:path*',
    '/applications/:path*',
    '/alerts/:path*',
    '/subscription/:path*',
    '/profile/:path*',
  ],
};
