import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { documentFor } from './inference';
import runtime from '../../../assets/recognition/runtime.json';
import wasm from '../../../assets/recognition/runtime.zip';
import weights from '../../../assets/recognition/food.zip';

async function local(id: number) {
  const asset = await Asset.fromModule(id).downloadAsync();
  if (!asset.localUri) throw Error('Asset unavailable');
  return new File(asset.localUri);
}
export async function prepareClassifier(uri: string) {
  const script = runtime.script;
  const hash = await digestStringAsync(CryptoDigestAlgorithm.SHA256, script);
  if (hash.toLowerCase() !== '654435ead2d823e56d5893ec53be49f6ddb7e827096561aae63501071470cf23')
    throw Error('Unexpected runtime');
  const engine = await local(wasm);
  const model = await local(weights);
  const context = ImageManipulator.manipulate(uri);
  try {
    const original = await context.renderAsync();
    try {
      const side = Math.floor((Math.min(original.width, original.height) * 224) / 256);
      const photo = await context
        .crop({
          width: side,
          height: side,
          originX: Math.floor((original.width - side) / 2),
          originY: Math.floor((original.height - side) / 2),
        })
        .resize({ width: 224, height: 224 })
        .renderAsync();
      try {
        const file = new File(
          (await photo.saveAsync({ format: SaveFormat.JPEG, compress: 0.98 })).uri,
        );
        try {
          const jpeg = await file.base64();
          return {
            source: { html: documentFor(script) },
            parts: [() => engine.base64(), () => model.base64(), async () => jpeg],
          };
        } finally {
          if (file.exists) file.delete();
        }
      } finally {
        photo.release();
      }
    } finally {
      original.release();
    }
  } finally {
    context.release();
  }
}
