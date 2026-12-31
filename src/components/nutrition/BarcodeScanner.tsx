import { CameraView, useCameraPermissions, type BarcodeSettings } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { AppText, Button, Chip } from '@/components/ui';
import { hapticSuccess } from '@/lib/haptics';

const formats: BarcodeSettings = { barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] };
type Props = { onScan: (code: string) => void };

// Mount separately so the inline preview releases its camera before the system scanner starts.
function SystemScanner({ onScan, fallback }: Props & { fallback: () => void }) {
  const callbacks = useRef({ onScan, fallback });
  useEffect(() => {
    callbacks.current = { onScan, fallback };
  }, [onScan, fallback]);
  useEffect(() => {
    let active = true;
    const listener = CameraView.onModernBarcodeScanned(({ data }) => {
      if (!active) return;
      if (Platform.OS === 'ios') void CameraView.dismissScanner().catch(() => undefined);
      callbacks.current.onScan(data);
    });
    const frame = requestAnimationFrame(() => {
      void CameraView.launchScanner({ ...formats, isHighlightingEnabled: true }).catch(() => {
        if (active) callbacks.current.fallback();
      });
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      listener.remove();
    };
  }, []);
  return <Button label="Use in-app camera" onPress={fallback} />;
}

export function Scanner({ onScan }: Props) {
  const [permission, request] = useCameraPermissions();
  const [error, setError] = useState(false);
  const [torch, setTorch] = useState(false);
  const [session, restart] = useState(0);
  const [system, setSystem] = useState(
    Platform.OS === 'android' && CameraView.isModernBarcodeScannerAvailable,
  );
  const scanned = useRef(false);
  function accept(code: string) {
    if (scanned.current || !code) return;
    scanned.current = true;
    hapticSuccess();
    onScan(code);
  }
  if (system) return <SystemScanner onScan={accept} fallback={() => setSystem(false)} />;
  return (
    <>
      <AppText tone="muted">
        Hold the package about a hand span away. Keep the whole barcode in view and tilt it to avoid
        glare.
      </AppText>
      {CameraView.isModernBarcodeScannerAvailable &&
        (permission?.granted || Platform.OS === 'android') && (
          <Button label="Use full-screen scanner" onPress={() => setSystem(true)} />
        )}
      {!permission?.granted ? (
        permission?.canAskAgain === false || error ? (
          <AppText>Enter the barcode manually or allow camera access in Settings.</AppText>
        ) : (
          <Button
            label="Allow camera access"
            onPress={() => request().catch(() => setError(true))}
          />
        )
      ) : (
        <>
          {error ? (
            <AppText accessibilityRole="alert">
              Camera unavailable. Retry or enter the code manually.
            </AppText>
          ) : (
            // On iOS Expo's off mode keeps continuous autofocus. Android handles focus natively.
            <CameraView
              key={session}
              style={{ height: 300 }}
              facing="back"
              autofocus="off"
              enableTorch={torch}
              barcodeScannerSettings={formats}
              onMountError={() => setError(true)}
              onBarcodeScanned={({ data }) => accept(data)}
            />
          )}
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {!error && <Chip label="Light" selected={torch} onPress={() => setTorch(!torch)} />}
            <Button
              compact
              label={error ? 'Retry camera' : 'Reset focus'}
              onPress={() => {
                setError(false);
                restart((value) => value + 1);
              }}
            />
          </View>
        </>
      )}
    </>
  );
}
