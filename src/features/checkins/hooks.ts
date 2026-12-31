import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getDb } from '@/db/client';
import { dayKey } from '@/lib/time';
import { useProfile } from '@/features/profile/profileStore';
import { parseDecimal, toKg, toCm, fromKg, fromCm, formatNumber } from '@/lib/units';

export const fields = ['weight', 'waist', 'hips', 'chest'] as const;
type Field = (typeof fields)[number];
export type Snapshot = Record<Field, number | null> & { day: string; hasPhoto: number };
export type Draft = Partial<Record<Field, string>> & { photo?: string; day: string };

export function useCheckins() {
  const client = useQueryClient();
  const { weightUnit, lengthUnit } = useProfile();
  function unit(k: Field) {
    return k === 'weight' ? weightUnit : lengthUnit;
  }
  function display(k: Field, n: number) {
    return (
      formatNumber(k === 'weight' ? fromKg(n, weightUnit) : fromCm(n, lengthUnit)) + ' ' + unit(k)
    );
  }
  const query = useQuery({
    queryKey: ['checkins'],
    queryFn: () =>
      getDb().all<Snapshot>(
        'SELECT day,weight,waist,hips,chest,photo IS NOT NULL AS hasPhoto FROM checkins ORDER BY day DESC',
      ),
  });
  const save = useMutation({
    mutationFn: async (draft: Draft | string) => {
      if (typeof draft === 'string') {
        await getDb().run('DELETE FROM checkins WHERE day=?', [draft]);
        client.removeQueries({ queryKey: ['checkin-photo', draft] });
        return;
      }
      const date = new Date(draft.day + 'T12:00:00');
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(draft.day) ||
        dayKey(date) !== draft.day ||
        draft.day > dayKey(Date.now())
      )
        throw Error('date');
      const nums = fields.map((k) => {
        const input = draft[k]?.trim();
        if (!input) return null;
        const n = parseDecimal(input);
        if (!n) throw Error('number');
        return k === 'weight' ? toKg(n, weightUnit) : toCm(n, lengthUnit);
      });

      await getDb().run(
        'INSERT INTO checkins(day,weight,waist,hips,chest,photo) VALUES(?,?,?,?,?,?)',
        [draft.day, ...nums, draft.photo ?? null],
      );
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['checkins'] }),
  });
  return { query, save, unit, display };
}
export function usePhoto(day: string) {
  return useQuery({
    queryKey: ['checkin-photo', day],
    gcTime: 0,
    queryFn: () =>
      getDb().first<{ photo: string }>('SELECT photo FROM checkins WHERE day=?', [day]),
  });
}
