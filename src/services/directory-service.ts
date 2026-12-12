import bundledDataset from '@/data/dataset.json';
import {
  directoryDatasetSchema,
  type DirectoryDataset,
} from '@/domain/types';
import { appConfig } from '@/constants/config';

export type FetchDatasetResult = {
  dataset: DirectoryDataset;
  fetchedAt: string;
};

export class DatasetValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatasetValidationError';
  }
}

/** The bundled seed is validated once; generated data must always satisfy the schema. */
export function loadBundledDataset(): DirectoryDataset {
  const result = directoryDatasetSchema.safeParse(bundledDataset);
  if (!result.success) {
    throw new DatasetValidationError(
      `Bundled dataset failed validation: ${result.error.issues[0]?.message ?? 'unknown error'}`,
    );
  }
  return result.data;
}

async function fetchJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), appConfig.requestTimeoutMs);

  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Data server returned HTTP ${response.status}`);
    }

    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Downloads and validates an updated directory dataset.
 *
 * Contract: docs/DATA-UPDATES.md. The response must match schemaVersion 1.
 */
export async function fetchRemoteDataset(url: string): Promise<FetchDatasetResult> {
  const payload = await fetchJson(url);
  const result = directoryDatasetSchema.safeParse(payload);

  if (!result.success) {
    const issue = result.error.issues[0];
    throw new DatasetValidationError(
      `Downloaded dataset failed validation${issue ? ` (${issue.path.join('.')}: ${issue.message})` : ''}`,
    );
  }

  return { dataset: result.data, fetchedAt: new Date().toISOString() };
}
