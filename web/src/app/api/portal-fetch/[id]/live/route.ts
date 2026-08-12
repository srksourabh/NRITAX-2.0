import { NextResponse } from 'next/server';

import { createPortalFetchClient } from '@/lib/portal-fetch/client';
import { requirePortalFetchSession } from '@/lib/portal-fetch/session-gate';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/**
 * Escalate to Mode B (live Browserbase view) or signal that the user finished login.
 * Body: { action?: 'open' | 'done' } — default open.
 */
export async function POST(req: Request, ctx: Ctx) {
  const gate = await requirePortalFetchSession();
  if (!gate.ok) {
    return NextResponse.json(
      { ok: false, message: gate.message },
      { status: gate.status },
    );
  }

  const { id } = await ctx.params;
  let action: 'open' | 'done' = 'open';
  try {
    const body = (await req.json()) as { action?: string };
    if (body.action === 'done') action = 'done';
  } catch {
    /* empty body = open */
  }

  const client = createPortalFetchClient();
  const result =
    action === 'done'
      ? await client.signalLiveDone(id, gate.user.id)
      : await client.requestLiveAssist(id, gate.user.id);

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, message: result.message, code: result.code },
      { status: result.code === '403' ? 403 : 400 },
    );
  }

  return NextResponse.json({ ok: true, ...result.data });
}
