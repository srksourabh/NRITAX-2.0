import { NextResponse } from 'next/server';

import { createPortalFetchClient } from '@/lib/portal-fetch/client';
import { requirePortalFetchSession } from '@/lib/portal-fetch/session-gate';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Poll job status — only the owning signed-in user may read artifacts / live URLs. */
export async function GET(_req: Request, ctx: Ctx) {
  const gate = await requirePortalFetchSession();
  if (!gate.ok) {
    return NextResponse.json(
      { ok: false, message: gate.message },
      { status: gate.status },
    );
  }

  const { id } = await ctx.params;
  const client = createPortalFetchClient();
  const result = await client.get(id, gate.user.id);

  if (!result.ok) {
    const status =
      result.code === 'SERVICE_UNAVAILABLE'
        ? 503
        : result.code === '403'
          ? 403
          : 404;
    return NextResponse.json(
      { ok: false, message: result.message, code: result.code },
      { status },
    );
  }

  return NextResponse.json({ ok: true, ...result.data });
}
