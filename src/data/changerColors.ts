export interface ChangerColorItem {
  id: string;
  name: string;
  hex: string;
  endHex: string;
  group: 'core' | 'extended';
  tags: string[];
}

export const CHANGER_COLORS: ChangerColorItem[] = [
  // Core requested 9 colours
  { id: 'c-red', name: 'Red', hex: '#E53935', endHex: '#B71C1C', group: 'core', tags: ['urgent', 'important', 'red'] },
  { id: 'c-blue', name: 'Blue', hex: '#1E88E5', endHex: '#1565C0', group: 'core', tags: ['work', 'projects', 'blue'] },
  { id: 'c-green', name: 'Green', hex: '#43A047', endHex: '#2E7D32', group: 'core', tags: ['done', 'approved', 'green'] },
  { id: 'c-yellow', name: 'Yellow', hex: '#F7CE5B', endHex: '#EAB308', group: 'core', tags: ['default', 'classic', 'yellow'] },
  { id: 'c-purple', name: 'Purple', hex: '#8E24AA', endHex: '#6A1B9A', group: 'core', tags: ['creative', 'music', 'purple', 'violet'] },
  { id: 'c-pink', name: 'Pink', hex: '#EC407A', endHex: '#C2185B', group: 'core', tags: ['personal', 'favorites', 'pink'] },
  { id: 'c-black', name: 'Black', hex: '#27272A', endHex: '#18181B', group: 'core', tags: ['private', 'dark', 'black'] },
  { id: 'c-orange', name: 'Orange', hex: '#FB8C00', endHex: '#E65100', group: 'core', tags: ['active', 'media', 'orange'] },
  { id: 'c-gold', name: 'Gold', hex: '#D4AF37', endHex: '#A67C00', group: 'core', tags: ['vip', 'star', 'finance', 'gold'] },

  // Extended curated palette
  { id: 'e-azure', name: 'Azure', hex: '#29B6F6', endHex: '#0288D1', group: 'extended', tags: ['sky', 'downloads', 'azure'] },
  { id: 'e-teal', name: 'Teal', hex: '#0D9488', endHex: '#0F766E', group: 'extended', tags: ['calm', 'research', 'teal'] },
  { id: 'e-emerald', name: 'Emerald', hex: '#10B981', endHex: '#047857', group: 'extended', tags: ['finance', 'emerald'] },
  { id: 'e-indigo', name: 'Indigo', hex: '#4F46E5', endHex: '#3730A3', group: 'extended', tags: ['code', 'dev', 'indigo'] },
  { id: 'e-rose', name: 'Rose', hex: '#F43F5E', endHex: '#BE123C', group: 'extended', tags: ['love', 'rose'] },
  { id: 'e-slate', name: 'Slate', hex: '#64748B', endHex: '#334155', group: 'extended', tags: ['archive', 'gray', 'slate'] },
  { id: 'e-brown', name: 'Brown', hex: '#8D6E63', endHex: '#5D4037', group: 'extended', tags: ['docs', 'books', 'brown'] },
  { id: 'e-white', name: 'Frost White', hex: '#F1F5F9', endHex: '#CBD5E1', group: 'extended', tags: ['clean', 'white', 'light'] },
];
