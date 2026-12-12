import { z } from 'zod';

/**
 * Runtime-validated domain models for the bundled and remotely synced data.
 *
 * Remote data is untrusted, so every field that the UI relies on is validated
 * here before it can reach the app state or the offline cache.
 */

const isoDateSchema = z.string().refine(
  (value) => !Number.isNaN(Date.parse(value)),
  'Expected an ISO-8601 date string',
);

export const BAND_VALUES = [
  'HF',
  '160m',
  '80m',
  '60m',
  '40m',
  '30m',
  '20m',
  '17m',
  '15m',
  '12m',
  '10m',
  '6m',
  '2m',
  '70cm',
  '23cm',
  '13cm',
] as const;

export const bandSchema = z.enum(BAND_VALUES);
export type Band = z.infer<typeof bandSchema>;

export const phoneSchema = z
  .string()
  .trim()
  .min(7)
  .max(24)
  .regex(/^[+()\-\s0-9]+$/, 'Phone numbers may only contain digits, spaces, +, -, ( and )');

export const coordinateSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const dataSourceSchema = z.object({
  name: z.string().min(1).max(120),
  publisher: z.string().min(1).max(160).optional(),
  url: z
    .url()
    .max(2048)
    .refine((value) => /^https?:\/\//i.test(value), 'Source URLs must use HTTP or HTTPS')
    .optional(),
  license: z.string().min(1).max(160).optional(),
  retrievedAt: isoDateSchema.optional(),
  note: z.string().max(500).optional(),
});

export const operatorSchema = z.object({
  id: z.string().min(1).max(64),
  callsign: z
    .string()
    .min(3)
    .max(32)
    .regex(/^[A-Z0-9/]+$/, 'Callsigns must use uppercase letters, digits and "/"'),
  name: z.string().min(1).max(120),
  city: z.string().min(1).max(120),
  region: z.string().min(1).max(120).nullable(),
  country: z.string().min(1).max(120),
  countryCode: z.string().length(2).regex(/^[A-Z]{2}$/),
  location: coordinateSchema.nullable(),
  locationPrecision: z.enum(['city', 'approximate', 'exact', 'none']),
  phone: phoneSchema.optional(),
  capabilities: z.array(bandSchema).max(16).default([]),
  sourceRow: z.number().int().positive().optional(),
  sourceCity: z.string().max(120).optional(),
  notes: z.string().max(500).optional(),
});

export const repeaterSchema = z.object({
  id: z.string().min(1).max(80),
  callsign: z.string().min(1).max(32),
  outputFrequencyMHz: z.number().positive().max(30000),
  inputFrequencyMHz: z.number().positive().max(30000).optional(),
  offsetMHz: z.number().min(-30000).max(30000).optional(),
  tone: z
    .object({
      type: z.enum(['ctcss', 'color-code']),
      value: z.string().min(1).max(32),
    })
    .nullable(),
  mode: z.enum(['FM', 'DMR', 'C4FM', 'D-STAR', 'NXDN', 'P25', 'M17']),
  band: z.enum(['6m', '2m', '70cm', '23cm', '13cm']),
  city: z.string().min(1).max(120),
  region: z.string().min(1).max(120).nullable(),
  country: z.string().min(1).max(120),
  countryCode: z.string().length(2).regex(/^[A-Z]{2}$/),
  location: coordinateSchema,
  locationPrecision: z.enum(['city', 'approximate', 'exact']),
  status: z.enum(['reported-operational', 'unknown', 'reported-offline']),
  verificationStatus: z.enum(['unverified', 'maintainer-verified', 'pars-verified']),
  source: dataSourceSchema,
  lastCheckedAt: isoDateSchema,
  notes: z.string().max(500).optional(),
});

export const datasetStatsSchema = z.object({
  sourceRows: z.number().int().nonnegative(),
  operators: z.number().int().nonnegative(),
  pakistanOperators: z.number().int().nonnegative(),
  mappedOperators: z.number().int().nonnegative(),
  operatorsWithPhone: z.number().int().nonnegative().optional(),
  operatorsWithCapabilities: z.number().int().nonnegative().optional(),
  cities: z.number().int().nonnegative(),
  repeaters: z.number().int().nonnegative(),
});

export const directoryDatasetSchema = z.object({
  schemaVersion: z.literal(1),
  version: z.string().min(1).max(64),
  generatedAt: isoDateSchema,
  title: z.string().min(1).max(200),
  stats: datasetStatsSchema.optional(),
  sources: z.array(dataSourceSchema).max(50),
  operators: z.array(operatorSchema).max(20000),
  repeaters: z.array(repeaterSchema).max(20000),
});

export type Coordinate = z.infer<typeof coordinateSchema>;
export type DataSource = z.infer<typeof dataSourceSchema>;
export type Operator = z.infer<typeof operatorSchema>;
export type Repeater = z.infer<typeof repeaterSchema>;
export type DirectoryDataset = z.infer<typeof directoryDatasetSchema>;

export const activityStatusSchema = z.enum(['active', 'idle', 'offline', 'unknown']);

export const repeaterActivitySchema = z.object({
  generatedAt: isoDateSchema,
  source: z.string().min(1).max(120).optional(),
  repeaters: z
    .array(
      z.object({
        repeaterId: z.string().min(1).max(80),
        status: activityStatusSchema,
        lastHeardAt: isoDateSchema.optional(),
        talkgroup: z.string().max(60).optional(),
        signalDbm: z.number().min(-160).max(0).optional(),
        note: z.string().max(200).optional(),
      }),
    )
    .max(5000),
});

export type RepeaterActivity = z.infer<typeof repeaterActivitySchema>;
export type RepeaterActivityEntry = RepeaterActivity['repeaters'][number];
