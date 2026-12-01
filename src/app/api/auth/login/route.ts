import { NextResponse } from "next/server";
import { passwordMatches, setSessionCookie } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const password = typeof body === "object" && body !== null && "password" in body && typeof body.password === "string" ? body.password : "";
    if (!password || password.length > 1024 || !passwordMatches(password)) {
      return NextResponse.json({ error: "Kata sandi tidak sesuai." }, { status: 401 });
    }
    const response = NextResponse.json({ ok: true });
    setSessionCookie(response);
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal masuk.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
