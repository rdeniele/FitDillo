import type { SqlExecutor } from '@/db/types';
// Preserve archived entries. A failed cancellation retries on the next launch.
export async function retireDailyAlerts(db: SqlExecutor, cancel: (id: string) => Promise<void>) {
  const rows = await db.all<{ notification: string }>(
    'SELECT DISTINCT notification FROM daily_events WHERE notification IS NOT NULL',
  );
  for (const { notification } of rows) {
    if (!notification || notification === 'nourishbase-rest') continue;
    try {
      await cancel(notification);
    } catch {
      continue;
    }
    await db.run('UPDATE daily_events SET notification=NULL WHERE notification=?', [notification]);
  }
}
