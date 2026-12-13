import { File, Paths } from 'expo-file-system';
import { EncodingType, StorageAccessFramework } from 'expo-file-system/legacy';

const CSV_FILE_NAME = 'ap2-directory-latest.csv';

export type DownloadedCsvInfo = {
  fileName: string;
  savedAt: string;
  sizeBytes: number;
};

export type CsvExportStatus = 'saved' | 'cancelled' | 'unavailable';

function latestCsvFile(): File {
  return new File(Paths.document, CSV_FILE_NAME);
}

function infoFromFile(file: File, fallbackBytes = 0): DownloadedCsvInfo {
  const info = file.info();
  return {
    fileName: CSV_FILE_NAME,
    savedAt: new Date(info.modificationTime ?? Date.now()).toISOString(),
    sizeBytes: info.size ?? fallbackBytes,
  };
}

/**
 * Keeps an app-private copy of the exact CSV that was imported from the remote
 * source. The copy is used by the "Save to phone" action in Settings.
 */
export async function saveDownloadedCsv(text: string): Promise<DownloadedCsvInfo> {
  const file = latestCsvFile();
  file.create({ overwrite: true });
  await file.write(text);
  return infoFromFile(file, text.length);
}

export async function getDownloadedCsvInfo(): Promise<DownloadedCsvInfo | null> {
  const file = latestCsvFile();
  if (!file.exists) return null;
  return infoFromFile(file);
}

export async function readDownloadedCsv(): Promise<{
  text: string;
  info: DownloadedCsvInfo;
} | null> {
  const file = latestCsvFile();
  if (!file.exists) return null;

  const text = await file.text();
  return { text, info: infoFromFile(file, text.length) };
}

/**
 * Opens the Android folder picker and writes a dated copy of the saved CSV.
 * The user chooses the destination (Downloads, Drive, a USB drive, …).
 */
export async function exportDownloadedCsvToDevice(): Promise<CsvExportStatus> {
  const stored = await readDownloadedCsv();
  if (!stored) return 'unavailable';

  const permissions = await StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!permissions.granted) return 'cancelled';

  const stamp = stored.info.savedAt.slice(0, 16).replace(/[:T]/g, '-');
  const baseName = `ap2-directory-${stamp}`;
  const targetUri = await StorageAccessFramework.createFileAsync(
    permissions.directoryUri,
    baseName,
    'text/csv',
  );
  await StorageAccessFramework.writeAsStringAsync(targetUri, stored.text, {
    encoding: EncodingType.UTF8,
  });
  return 'saved';
}
