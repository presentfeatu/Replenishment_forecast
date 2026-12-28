export type AudienceLens = 'all' | 'demand' | 'investor';
export type PageView = 'overview' | 'demand' | 'investor' | 'bp';

export function parseHashToView(hash: string): PageView {
  const normalized = hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (normalized === 'demand') return 'demand';
  if (normalized === 'investor') return 'investor';
  if (normalized === 'bp') return 'bp';
  return 'overview';
}

export function viewToHash(view: PageView): string {
  if (view === 'overview') return '#/';
  return `#/${view}`;
}
