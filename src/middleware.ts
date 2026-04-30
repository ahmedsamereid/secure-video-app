import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!pathname.startsWith("/streams/")) {
    return NextResponse.next();
  }

  // CORS Preflight
  if (request.method === "OPTIONS") {
    return new NextResponse(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Authorization, Content-Type",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  // استخراج التوكن — Header له أولوية على Query Param
  const authHeader = request.headers.get("authorization");
  const token =
    authHeader?.startsWith("Bearer ") 
      ? authHeader.slice(7) 
      : request.nextUrl.searchParams.get("token");

  const segment = pathname.split("/").pop() ?? pathname;
  const source = authHeader ? "Header" : token ? "Query" : "Missing";
  console.log(`[Middleware] ${segment} | Token: ${source}`);

  if (!token) {
    console.warn(`[Blocked] No token — ${pathname}`);
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    await jwtVerify(token, SECRET);

    console.log(`[Allowed] ${segment}`);

    const response = NextResponse.next();
    response.headers.set("Access-Control-Allow-Origin", "*");
    response.headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
    return response;
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Unknown";
    console.error(`[Rejected] ${segment} — ${reason}`);
    return new NextResponse("Invalid or Expired Session", { status: 401 });
  }
}

export const config = {
  matcher: "/streams/:path*",
};