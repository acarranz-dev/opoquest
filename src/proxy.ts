import { NextResponse, type NextRequest } from "next/server";

/**
 * Password-protects the whole site with HTTP Basic Auth (any user name, password
 * in APP_PASSWORD). Fails closed in production if APP_PASSWORD is missing, so the
 * study material is never exposed by accident. Open in local development when unset.
 */
export function proxy(request: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) {
    if (process.env.NODE_ENV === "production") {
      return new NextResponse("OpoQuest: falta configurar APP_PASSWORD.", { status: 503 });
    }
    return NextResponse.next();
  }

  const header = request.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    let decoded = "";
    try {
      decoded = atob(header.slice(6));
    } catch {
      // malformed header: fall through to the challenge
    }
    const given = decoded.slice(decoded.indexOf(":") + 1);
    if (safeEqual(given, password)) return NextResponse.next();
  }

  return new NextResponse("Cal contrasenya", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="OpoQuest", charset="UTF-8"' },
  });
}

/** Constant-time comparison so response timing does not leak the password. */
function safeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export const config = {
  // everything except Next's static assets
  matcher: ["/((?!_next/static|_next/image).*)"],
};
