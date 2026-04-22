import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { GameStatus } from "@prisma/client"

const VALID_STATUSES = new Set(Object.values(GameStatus))

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params

  let body: { status?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  const rawStatus = (body.status ?? "").toUpperCase() as GameStatus
  if (!VALID_STATUSES.has(rawStatus)) {
    return NextResponse.json(
      { error: `Invalid status. Allowed: ${[...VALID_STATUSES].join(", ")}` },
      { status: 400 },
    )
  }

  try {
    const updated = await prisma.userGame.update({
      where: { id },
      data: { status: rawStatus },
      select: { id: true, appId: true, status: true },
    })
    return NextResponse.json({ success: true, data: updated })
  } catch (err) {
    console.error("[user-games/PATCH] DB error:", err)
    return NextResponse.json({ error: "Database update failed" }, { status: 500 })
  }
}
