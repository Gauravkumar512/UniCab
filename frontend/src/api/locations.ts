// to be changed in prod
export const LOCATIONS = [
  'Campus Main Gate',
  'Railway Station',
  'Airport',
  'Bus Stand',
  'City Mall',
  'Metro Station',
  'Tech Park',
  'Hostel Gate',
  'Main Market',
  'ISBT',
] as const;

export type Location = (typeof LOCATIONS)[number];
