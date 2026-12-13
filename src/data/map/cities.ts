export type MapCity = {
  name: string;
  latitude: number;
  longitude: number;
};

/** Major landmarks used as subtle map labels, not as data records. */
export const MAP_CITIES: readonly MapCity[] = [
  { name: 'Karachi', latitude: 24.8607, longitude: 67.0011 },
  { name: 'Lahore', latitude: 31.5204, longitude: 74.3587 },
  { name: 'Islamabad', latitude: 33.6844, longitude: 73.0479 },
  { name: 'Peshawar', latitude: 34.0151, longitude: 71.5249 },
  { name: 'Quetta', latitude: 30.1798, longitude: 66.975 },
  { name: 'Multan', latitude: 30.1575, longitude: 71.5249 },
  { name: 'Rawalpindi', latitude: 33.5651, longitude: 73.0169 },
  { name: 'Faisalabad', latitude: 31.4504, longitude: 73.135 },
  { name: 'Hyderabad', latitude: 25.396, longitude: 68.3578 },
  { name: 'Gujranwala', latitude: 32.1877, longitude: 74.1945 },
  { name: 'Sialkot', latitude: 32.4945, longitude: 74.5229 },
  { name: 'Gilgit', latitude: 35.9208, longitude: 74.3144 },
  { name: 'Skardu', latitude: 35.2971, longitude: 75.6333 },
  { name: 'Gwadar', latitude: 25.1264, longitude: 62.3225 },
];
