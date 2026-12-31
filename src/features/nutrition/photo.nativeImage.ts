import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'jpeg-js';
import { histogram } from './photo';

export async function extract(uri: string) {
  const context = ImageManipulator.manipulate(uri);
  try {
    const image = await context.resize({ width: 32, height: 32 }).renderAsync();
    try {
      const jpeg = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.9 });
      const file = new File(jpeg.uri);
      try {
        const bytes = await file.bytes();
        return histogram(
          decode(bytes, {
            useTArray: true,
            formatAsRGBA: true,
            maxResolutionInMP: 1,
            maxMemoryUsageInMB: 16,
          }).data,
        );
      } finally {
        if (file.exists) file.delete();
      }
    } finally {
      image.release();
    }
  } finally {
    context.release();
  }
}
