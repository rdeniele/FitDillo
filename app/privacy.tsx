import { useState } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Screen,
  AppText,
  SectionHeader,
  Button,
  Chip,
  TextField,
  ConfirmDialog,
} from '@/components/ui';
import { useGoBack } from '@/lib/navigation';
import { DeviceLockSetting } from '@/components/DeviceGate';
import { useActiveWorkoutStore } from '@/features/workout/activeWorkoutStore';
import { createKey, exportBackup, readBackup, replaceLocalData } from '@/features/privacy/transfer';

export default function Privacy() {
  const router = useRouter();
  const back = useGoBack();
  const active = useActiveWorkoutStore((s) => !!s.workout);
  const [code, setCode] = useState('');
  const [input, setInput] = useState('');
  const [photos, setPhotos] = useState(false);
  const [pending, setPending] = useState<{ data?: string }>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await work();
    } catch {
      setMessage(
        'Could not complete the operation. Check the recovery key, file version, size and available storage.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen title="Privacy and backups" onBack={busy ? undefined : back}>
      <DeviceLockSetting />
      <AppText>
        Records stay on this device. Save your encrypted file somewhere private and keep the
        recovery key separately. A lost key cannot be recovered.
      </AppText>
      {message && <AppText accessibilityRole="alert">{message}</AppText>}
      {active ? (
        <AppText>
          Finish or discard your active workout before managing backups or erasing data.
        </AppText>
      ) : (
        <>
          {Platform.OS !== 'web' && (
            <>
              <SectionHeader title="Encrypted backup" />
              <AppText tone="muted">
                Includes settings, meals, measurements, routines and history. Check-in dates are
                kept even when private photos are excluded. Maximum file size 32 MB.
              </AppText>
              <Chip
                label="Include private photos"
                selected={photos}
                onPress={() => setPhotos(!photos)}
              />
              {!code ? (
                <Button
                  disabled={busy}
                  label="Generate recovery key"
                  onPress={() => void run(async () => setCode(await createKey()))}
                />
              ) : (
                <>
                  <AppText selectable>{code}</AppText>
                  <Button
                    label="I saved my key · Export"
                    disabled={busy}
                    onPress={() => void run(() => exportBackup(code, photos))}
                  />
                  <Button label="Hide and forget key" disabled={busy} onPress={() => setCode('')} />
                </>
              )}
              <SectionHeader title="Restore from file" />
              <AppText tone="muted">
                Only use your own backup from the same database version. Restoring replaces all
                records, including photos.
              </AppText>
              <TextField
                label="Recovery key"
                value={input}
                onChangeText={setInput}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Button
                label="Choose backup"
                disabled={busy || !/^[a-f0-9]{64}$/i.test(input.trim())}
                onPress={() =>
                  void run(async () => {
                    const data = await readBackup(input);
                    if (data) setPending({ data });
                  })
                }
              />
            </>
          )}
          <SectionHeader title="Erase local records" />
          <AppText tone="muted">
            Removes the diary, workouts, photos, archived entries and settings from the app.
            External backups and original images are unaffected.
          </AppText>
          <Button
            variant="danger"
            label="Erase all records"
            disabled={busy}
            onPress={() => setPending({})}
          />
          <ConfirmDialog
            visible={!!pending}
            title={pending?.data ? 'Replace all local records?' : 'Erase all local records?'}
            message="This cannot be undone. All local reminders will be cancelled."
            destructive
            confirmLabel={pending?.data ? 'Replace' : 'Erase'}
            onCancel={() => setPending(undefined)}
            onConfirm={() => {
              if (!pending) return;
              const data = pending.data;
              setPending(undefined);
              void run(async () => {
                const warning = await replaceLocalData(data);
                setCode('');
                setInput('');
                if (warning)
                  setMessage(
                    'Data updated. Check system notifications because reminder cancellation failed.',
                  );
                else router.replace('/');
              });
            }}
          />
        </>
      )}
    </Screen>
  );
}
