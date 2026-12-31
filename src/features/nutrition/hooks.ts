import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getDb } from '@/db/client';
import { entries, saveEntry, removeEntry, type Entry, weeklyNutrition, recentFoods } from './log';
import { dayKey } from '@/lib/time';
import { listLibrary, updateLibrary, type Saved } from './library';
export function useRecentFoods() {
  return useQuery({ queryKey: ['food', 'recent'], queryFn: () => recentFoods(getDb()) });
}
export function useWeeklyNutrition(end: Date) {
  return useQuery({
    queryKey: ['food', 'week', dayKey(end)],
    queryFn: () => weeklyNutrition(getDb(), end),
  });
}
export function useLibrary() {
  const client = useQueryClient();
  const library = useQuery({ queryKey: ['food-library'], queryFn: () => listLibrary(getDb()) });
  const save = useMutation({
    mutationFn: (change: Saved | string) => updateLibrary(getDb(), change),
    onSuccess: () => client.invalidateQueries({ queryKey: ['food-library'] }),
  });
  return { library, save };
}
export function useFoodLog(day: string) {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ['food', day], queryFn: () => entries(getDb(), day) });
  const change = useMutation({
    mutationFn: async (input: Entry | string) => {
      if (typeof input === 'string') await removeEntry(getDb(), input);
      else await saveEntry(getDb(), day, input);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['food'] }),
  });
  return { query, change };
}
