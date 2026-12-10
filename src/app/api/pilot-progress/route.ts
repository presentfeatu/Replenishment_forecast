import { NextRequest, NextResponse } from "next/server";
import { listAccessKeys } from "@/lib/accessKeysStore";

const TOTAL_PILOT_SLOTS = 10;

function buildCorsHeaders(request: NextRequest): HeadersInit {
  const origin = request.headers.get("origin") || "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: buildCorsHeaders(request),
  });
}

export async function GET(request: NextRequest) {
  const activeCount = listAccessKeys().filter((k) => k.status === "active").length;
  return NextResponse.json(
    {
      totalSlots: TOTAL_PILOT_SLOTS,
      enrolledSlots: Math.min(TOTAL_PILOT_SLOTS, activeCount),
    },
    { headers: buildCorsHeaders(request) }
  );
}
