import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import type { Database } from "./utils/supabase/database.types";

function redirectWithCookies(response: NextResponse, request: NextRequest, path: string) {
  const redirect = NextResponse.redirect(new URL(path, request.url));
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return new NextResponse("Supabase environment variables are not configured.", { status: 500 });
  }

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError && user) {
    return new NextResponse("Unable to verify the Supabase session.", { status: 503 });
  }

  const pathname = request.nextUrl.pathname;
  const isLoginPage = pathname === "/login";
  const isApiRoute = pathname.startsWith("/api/");

  if (!user) {
    if (isLoginPage || isApiRoute) return response;
    return redirectWithCookies(response, request, "/login");
  }
  if (isApiRoute) return response;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    return new NextResponse("Unable to verify the user profile.", { status: 503 });
  }
  if (!profile?.is_active) {
    await supabase.auth.signOut();
    if (isLoginPage || isApiRoute) return response;
    return redirectWithCookies(response, request, "/login");
  }
  if (isLoginPage) return redirectWithCookies(response, request, "/");

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|auth/callback).*)"],
};
