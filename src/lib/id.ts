import { randomUUID } from 'expo-crypto';

/** Stable, collision-resistant ids generated on device, safe to keep when sync arrives. */
export function newId(): string {
  return randomUUID();
}
