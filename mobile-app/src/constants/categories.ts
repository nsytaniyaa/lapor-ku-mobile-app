export const CATEGORIES = [
  'Infrastruktur',
  'Kebersihan',
  'Keamanan',
  'Fasilitas Umum',
  'Lingkungan',
  'Transportasi',
  'Lainnya',
];

export const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending', color: '#f59e0b' },
  { value: 'in_progress', label: 'In Progress', color: '#3b82f6' },
  { value: 'resolved', label: 'Resolved', color: '#10b981' },
];

export const STATUS_COLORS: Record<string, string> = {
  pending: '#f59e0b',
  in_progress: '#3b82f6',
  resolved: '#10b981',
};
