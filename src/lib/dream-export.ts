// Prépare une version texte des rêves pour le partage ou l'export.

import { formatDate } from '@/lib/text';
import { DREAM_TYPE_LABELS, TONE_LABELS, type Dream } from '@/types/dream';

export function formatDreamForExport(dream: Dream): string {
  const lines = [
    formatDate(dream.dreamDate),
    `${DREAM_TYPE_LABELS[dream.type]} · ${TONE_LABELS[dream.tone]} · Clarté ${dream.clarity}/5`,
  ];

  if (dream.characters.length > 0) lines.push(`Personnages : ${dream.characters.join(', ')}`);
  if (dream.tags.length > 0) lines.push(dream.tags.map((tag) => `#${tag.label}`).join(' '));

  return [...lines, '', dream.text].join('\n');
}

export function formatJournalForExport(dreams: Dream[]): string {
  return `Journal de rêves\n\n${dreams.map(formatDreamForExport).join('\n\n──────────\n\n')}`;
}
