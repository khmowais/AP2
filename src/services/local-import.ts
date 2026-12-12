import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { MAX_CSV_BYTES, CsvImportError } from '@/services/csv-import';

export type PickedCsv = {
  name: string;
  text: string;
  sizeBytes: number;
};

/**
 * Opens the system file picker and returns the CSV text.
 *
 * Android uses the Storage Access Framework (no runtime storage permission).
 * The file is copied to the app cache before reading.
 */
export async function pickCsvFile(): Promise<PickedCsv | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || result.assets.length === 0) return null;

  const asset = result.assets[0];
  const sizeBytes = asset.size ?? 0;

  if (sizeBytes > MAX_CSV_BYTES) {
    throw new CsvImportError('The chosen file is larger than the 5 MB import limit.');
  }

  let text: string;
  try {
    if (Platform.OS === 'web' && asset.file) {
      text = await asset.file.text();
    } else {
      text = await new File(asset.uri).text();
    }
  } catch (error) {
    console.warn('Selected file could not be read', error);
    throw new CsvImportError('That file could not be read. Try choosing it again.');
  }

  if (text.trim().length === 0) {
    throw new CsvImportError('The chosen file is empty.');
  }

  return {
    name: asset.name || 'import.csv',
    text,
    sizeBytes: sizeBytes || text.length,
  };
}
