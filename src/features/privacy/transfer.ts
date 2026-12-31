import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import { getDocumentAsync } from 'expo-document-picker';
import { shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';
import { getDb } from '@/db/client';
import { bootstrap } from '@/boot/bootstrap';
import { queryClient } from '@/lib/query';
import { snapshot, replaceRecords } from './archive';

const limit = 32 * 1024 * 1024;
export async function createKey() {
  return (await AESEncryptionKey.generate()).encoded('hex');
}
export async function exportBackup(code: string, photos: boolean) {
  const key = await AESEncryptionKey.import(code, 'hex');
  const bytes = new TextEncoder().encode(await snapshot(getDb(), photos));
  if (bytes.length > limit - 64) throw Error('Large backup');
  const sealed = await aesEncryptAsync(bytes, key);
  const file = new File(Paths.cache, 'FitDillo-' + Date.now() + '.nb');
  try {
    file.create();
    file.write(await sealed.combined());
    await shareAsync(file.uri, {
      dialogTitle: 'Save encrypted backup',
      mimeType: 'application/octet-stream',
    });
  } finally {
    if (file.exists) file.delete();
  }
}
export async function readBackup(code: string) {
  const result = await getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
  if (result.canceled || !result.assets[0]) return;
  const file = new File(result.assets[0].uri);
  try {
    if (file.size > limit) throw Error('Large file');
    const key = await AESEncryptionKey.import(code.trim(), 'hex');
    const bytes = await aesDecryptAsync(AESSealedData.fromCombined(await file.bytes()), key);
    return new TextDecoder().decode(bytes);
  } finally {
    if (file.uri.startsWith(Paths.cache.uri + '/') && file.exists) file.delete();
  }
}
export async function replaceLocalData(data?: string) {
  await queryClient.cancelQueries();
  await replaceRecords(getDb(), data);
  let warning = false;
  if (Platform.OS !== 'web') {
    try {
      const api = await import('expo-notifications');
      await api.cancelAllScheduledNotificationsAsync();
    } catch {
      warning = true;
    }
  }
  queryClient.clear();
  await bootstrap();
  return warning;
}
