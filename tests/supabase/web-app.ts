import { spawn, type ChildProcess } from "node:child_process";
import { createServerClient } from "@supabase/ssr";
import { apiUrl, publishableKey } from "./stack";

const port = 3210;
export const siteUrl = `http://localhost:${port}`;

/** Starts the production build, connected to the local stack. */
export async function startWebApp(): Promise<ChildProcess> {
  const app = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--port", String(port)],
    {
      cwd: "apps/web",
      env: {
        ...process.env,
        NODE_ENV: "production",
        SUPABASE_URL: apiUrl,
        SUPABASE_PUBLISHABLE_KEY: publishableKey,
        SITE_URL: siteUrl,
      },
      stdio: ["ignore", "ignore", "inherit"],
    },
  );
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      await fetch(siteUrl);
      return app;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  app.kill();
  throw new Error("The web app did not start. Run pnpm build first.");
}

/** A minimal browser: it keeps cookies and submits forms, but runs no scripts. */
export class Visitor {
  readonly cookies = new Map<string, string>();

  async open(path: string, init: RequestInit = {}) {
    const response = await fetch(new URL(path, siteUrl), {
      redirect: "manual",
      ...init,
      headers: {
        ...init.headers,
        cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; "),
      },
    });
    for (const line of response.headers.getSetCookie()) {
      const [pair = ""] = line.split(";");
      const split = pair.indexOf("=");
      const value = pair.slice(split + 1);
      if (value === "" || /max-age=0\b/i.test(line)) this.cookies.delete(pair.slice(0, split));
      else this.cookies.set(pair.slice(0, split), value);
    }
    return {
      status: response.status,
      location: response.headers.get("location"),
      headers: response.headers,
      text: await response.text(),
    };
  }

  /** Submits the form that contains the given button text. */
  async submit(path: string, buttonText: string, values: Record<string, string> = {}) {
    const { text } = await this.open(path);
    const form = text.match(/<form[\s\S]*?<\/form>/g)?.find((html) => html.includes(buttonText));
    if (!form) throw new Error(`No form with "${buttonText}" on ${path}`);
    const body = new FormData();
    for (const [input] of form.matchAll(/<input type="hidden"[^>]*>/g)) {
      const attribute = (name: string) =>
        (new RegExp(` ${name}="([^"]*)"`).exec(input)?.[1] ?? "")
          .replaceAll("&quot;", '"')
          .replaceAll("&amp;", "&");
      body.append(attribute("name"), attribute("value"));
    }
    for (const [name, value] of Object.entries(values)) body.set(name, value);
    return this.open(path, { method: "POST", body, headers: { origin: siteUrl } });
  }

  /** Stands in for Google: gives this visitor the session cookies of a test account. */
  async signIn(email: string, password: string) {
    const supabase = createServerClient(apiUrl, publishableKey, {
      cookies: {
        getAll: () => [...this.cookies].map(([name, value]) => ({ name, value })),
        setAll: (changes) => {
          for (const { name, value } of changes) this.cookies.set(name, value);
        },
      },
    });
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }
}
