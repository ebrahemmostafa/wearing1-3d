import { NextResponse, type NextRequest } from "next/server";
import { cacheKeyFor, clientId, config, getOrGenerate, isEnabled, parseOutfit, rateLimited, getCached } from "@/lib/server/try-on";

export const runtime = "nodejs";
export const maxDuration = 120;

/** GET /api/try-on → is AI try-on available? (never exposes the key) */
export function GET() {
  return NextResponse.json({ enabled: isEnabled(), model: isEnabled() ? config.model : null });
}

/** POST /api/try-on  { outfit: { top?: id, outer?: id, bottom?: id, shoes?: id, hat?: id } } */
export async function POST(req: NextRequest) {
  if (!isEnabled()) {
    return NextResponse.json({ error: "AI try-on is not configured (set GEMINI_API_KEY).", fallback: true }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as { outfit?: unknown } | null;
  const outfit = parseOutfit(body?.outfit);
  if (!outfit) return NextResponse.json({ error: "Invalid outfit." }, { status: 400 });

  const key = cacheKeyFor(outfit);

  // Cached looks are free; only new generations count towards the limits.
  if (!(await getCached(key)) && rateLimited(clientId(req.headers))) {
    return NextResponse.json({ error: "Too many new looks for now. Try again in a little while.", fallback: true }, { status: 429 });
  }

  try {
    const { image, cached } = await getOrGenerate(outfit);
    return NextResponse.json({ key, cached, image: `data:${image.mime};base64,${image.data}` });
  } catch (err) {
    // Details (model errors, file paths) stay in the server log.
    console.error("[try-on]", err);
    return NextResponse.json({ error: "We couldn't dress the mannequin this time.", fallback: true }, { status: 502 });
  }
}
