import { NextResponse, type NextRequest } from "next/server";
import { createClient, getAuthConfig } from "@/auth/server";

/** Google sends the learner back here through Supabase. */
export async function GET(request: NextRequest) {
  const config = getAuthConfig();
  if (!config) return new NextResponse(null, { status: 404 });
  const go = (path: string) => NextResponse.redirect(new URL(path, config.siteUrl));

  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  if (!code) {
    return go(
      searchParams.get("error") === "access_denied"
        ? "/masuk?info=cancelled"
        : "/masuk?info=failed",
    );
  }
  const supabase = await createClient(config);
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("Login failed", { code: error.code });
    return go("/masuk?info=failed");
  }
  return go("/belajar");
}
