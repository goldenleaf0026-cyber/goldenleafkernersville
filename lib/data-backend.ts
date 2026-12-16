export type DataBackend = 'postgres' | 'mongodb';

export function getSelectedDataBackend(): DataBackend {
  const raw = (process.env.DATA_BACKEND || 'postgres').trim().toLowerCase();
  if (raw === 'mongodb' || raw === 'mongo') return 'mongodb';
  return 'postgres';
}

export function isMongoBackend(): boolean {
  return getSelectedDataBackend() === 'mongodb';
}
