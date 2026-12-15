import { ok } from '@goton/shared-types';
import { replyCachedEnvelope } from '../../../core/http/cached-reply';
import type { Router } from '../../../core/http/router';
import type { AppContainer } from '../../../app/container';

/** GET /api/leaderboard?period=7d|30d: top traders, creators and referrers (cached 2 min). */
export function registerLeaderboardRoutes(router: Router, deps: AppContainer): void {
  const { cache, leaderboardService } = deps;
  router.on('GET', '/api/leaderboard', ({ url, replyEnvelope }) => {
    const period = url.searchParams.get('period') === '30d' ? '30d' : '7d';
    return replyCachedEnvelope(cache, replyEnvelope, `leaderboard:${period}`, 120, async () =>
      ok(await leaderboardService.get(period)),
    );
  });
}
