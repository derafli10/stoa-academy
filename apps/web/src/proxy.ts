import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { cookieOptions, readAuthConfig } from "@/auth/rules";

/**
 * Keeps the login session fresh, because pages cannot set cookies while rendering.
 * It does not protect pages: each page and action checks the account itself.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const config = readAuthConfig(process.env);
  if (!config) return response;

  const supabase = createServerClient(config.supabaseUrl, config.publishableKey, {
    cookieOptions: cookieOptions(config),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(changes, headers) {
        for (const { name, value } of changes) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of changes) response.cookies.set(name, value, options);
        // Stops shared caches from storing a response that carries a session.
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      },
    },
  });
  await supabase.auth.getClaims();
  return response;
}

export const config = { matcher: ["/masuk", "/persiapan", "/akun/:path*", "/belajar/:path*"] };
