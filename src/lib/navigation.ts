import { useRouter } from 'expo-router';
import { useCallback } from 'react';

/**
 * Goes back, or to the home tab when there is nothing to go back to (the screen was
 * opened directly, as happens on web after a reload).
 */
export function useGoBack(): () => void {
  const router = useRouter();
  return useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);
}
