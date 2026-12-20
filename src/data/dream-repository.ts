// src/data/dream-repository.ts
// Toutes les opérations sur les rêves : création, lecture, modification,
// suppression et recherche. Les écrans n'écrivent jamais de SQL eux-mêmes.

import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { normalizeLabel } from '@/lib/text';
import type { Dream, DreamInput, DreamType, Tag, Tone } from '@/types/dream';

/** Chaque critère est facultatif. */
export type DreamFilters = {
  query?: string; // mots-clés : cherchés dans le récit, les personnages et les tags
  type?: DreamType;
  tone?: Tone;
  tagId?: string;
};

/** Une ligne de la table `dreams`, avec ses tags agrégés en JSON. */
type DreamRow = {
  id: string;
  text: string;
  dream_date: string;
  type: DreamType;
  tone: Tone;
  clarity: number;
  characters: string;
  tags: string;
  created_at: string;
  updated_at: string;
};

/** Transforme une ligne SQLite en rêve, avec ses listes de personnages et de tags. */
function rowToDream(row: DreamRow): Dream {
  return {
    id: row.id,
    text: row.text,
    dreamDate: row.dream_date,
    type: row.type,
    tone: row.tone,
    clarity: row.clarity,
    characters: JSON.parse(row.characters) as string[],
    // Sans tag, le LEFT JOIN renvoie quand même une entrée avec un identifiant nul.
    tags: (JSON.parse(row.tags) as (Tag | { id: null })[])
      .filter((tag): tag is Tag => tag.id !== null)
      .sort((a, b) => a.label.localeCompare(b.label, 'fr')),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Regroupe le récit, les personnages et les tags pour la recherche. */
function buildSearchText(input: DreamInput): string {
  return normalizeLabel([input.text, ...input.characters, ...input.tags].join(' '));
}

/**
 * Retrouve ou crée chaque tag. La colonne `normalized` est UNIQUE :
 * c'est la base de données qui garantit qu'un même tag n'existe qu'une fois.
 */
async function findOrCreateTags(db: SQLiteDatabase, labels: string[]): Promise<Tag[]> {
  const tags: Tag[] = [];
  for (const label of labels) {
    const normalized = normalizeLabel(label);
    if (!normalized) continue;

    // INSERT … ON CONFLICT DO NOTHING : n'insère que si le tag n'existe pas encore
    await db.runAsync(
      'INSERT INTO tags (id, label, normalized) VALUES (?, ?, ?) ON CONFLICT(normalized) DO NOTHING',
      randomUUID(),
      label.trim(),
      normalized,
    );
    const tag = await db.getFirstAsync<Tag>(
      'SELECT id, label FROM tags WHERE normalized = ?',
      normalized,
    );
    if (tag && !tags.some((t) => t.id === tag.id)) tags.push(tag);
  }
  return tags;
}

/** Remplace les liens d'un rêve par ceux correspondant aux tags du formulaire. */
async function linkTags(db: SQLiteDatabase, dreamId: string, labels: string[]): Promise<void> {
  await db.runAsync('DELETE FROM dream_tags WHERE dream_id = ?', dreamId);
  for (const tag of await findOrCreateTags(db, labels)) {
    await db.runAsync('INSERT INTO dream_tags (dream_id, tag_id) VALUES (?, ?)', dreamId, tag.id);
  }
}

const pendingWrites = new WeakMap<SQLiteDatabase, Promise<unknown>>();

/** Fait passer les écritures une par une sur la même connexion. */
function queueDreamWrite<T>(db: SQLiteDatabase, operation: () => Promise<T>): Promise<T> {
  const write = (pendingWrites.get(db) ?? Promise.resolve()).then(operation);
  pendingWrites.set(db, write.catch(() => undefined));
  return write;
}

const SELECT_DREAMS = `
  SELECT d.*,
         json_group_array(json_object('id', t.id, 'label', t.label)) AS tags
  FROM dreams d
  LEFT JOIN dream_tags dt ON dt.dream_id = d.id
  LEFT JOIN tags t ON t.id = dt.tag_id`;

/** Recherche les rêves selon les filtres, du plus récent au plus ancien. */
export async function searchDreams(db: SQLiteDatabase, filters: DreamFilters = {}): Promise<Dream[]> {
  await pendingWrites.get(db);
  const where: string[] = [];
  const params: string[] = [];

  // On cherche chaque mot et on échappe les caractères spéciaux de LIKE.
  const words = (filters.query ?? '').split(/\s+/).map(normalizeLabel).filter(Boolean);
  for (const word of words) {
    where.push("d.search_text LIKE ? ESCAPE '\\'");
    params.push(`%${word.replace(/[\\%_]/g, '\\$&')}%`);
  }
  if (filters.type) {
    where.push('d.type = ?');
    params.push(filters.type);
  }
  if (filters.tone) {
    where.push('d.tone = ?');
    params.push(filters.tone);
  }
  if (filters.tagId) {
    // Filtrer dans une sous-requête conserve tous les tags à l'affichage du rêve.
    where.push('d.id IN (SELECT dream_id FROM dream_tags WHERE tag_id = ?)');
    params.push(filters.tagId);
  }

  const sql = `${SELECT_DREAMS}
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    GROUP BY d.id
    ORDER BY d.dream_date DESC, d.created_at DESC`;

  const rows = await db.getAllAsync<DreamRow>(sql, params);
  return rows.map(rowToDream);
}

/** Renvoie les tags liés à au moins un rêve, triés par libellé. */
export async function listTags(db: SQLiteDatabase): Promise<Tag[]> {
  await pendingWrites.get(db);
  const tags = await db.getAllAsync<Tag>(`
    SELECT DISTINCT t.id, t.label
    FROM dream_tags dt
    JOIN tags t ON t.id = dt.tag_id`);
  return tags.sort((a, b) => a.label.localeCompare(b.label, 'fr'));
}

/** Charge un rêve avec ses tags, ou renvoie null si le rêve est introuvable. */
export async function getDream(db: SQLiteDatabase, id: string): Promise<Dream | null> {
  await pendingWrites.get(db);
  const row = await db.getFirstAsync<DreamRow>(`${SELECT_DREAMS} WHERE d.id = ? GROUP BY d.id`, id);
  return row ? rowToDream(row) : null;
}

/** Crée un rêve et associe ses tags dans une même transaction. */
export async function createDream(db: SQLiteDatabase, input: DreamInput): Promise<string> {
  const id = randomUUID();
  const now = new Date().toISOString();
  // Transaction : soit tout est enregistré (rêve + tags), soit rien.
  await queueDreamWrite(db, () =>
    db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO dreams (id, text, dream_date, type, tone, clarity, characters, search_text, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        input.text,
        input.dreamDate,
        input.type,
        input.tone,
        input.clarity,
        JSON.stringify(input.characters),
        buildSearchText(input),
        now,
        now,
      );
      await linkTags(db, id, input.tags);
    }),
  );
  return id;
}

/** Met à jour les champs et les tags du rêve dans une seule transaction. */
export async function updateDream(db: SQLiteDatabase, id: string, input: DreamInput): Promise<void> {
  await queueDreamWrite(db, () =>
    db.withTransactionAsync(async () => {
      const { changes } = await db.runAsync(
        `UPDATE dreams
         SET text = ?, dream_date = ?, type = ?, tone = ?, clarity = ?, characters = ?,
             search_text = ?, updated_at = ?
         WHERE id = ?`,
        input.text,
        input.dreamDate,
        input.type,
        input.tone,
        input.clarity,
        JSON.stringify(input.characters),
        buildSearchText(input),
        new Date().toISOString(),
        id,
      );
      if (changes === 0) throw new Error('Ce rêve n’existe plus.');

      await linkTags(db, id, input.tags);
    }),
  );
}

/** Supprime le rêve. SQLite efface ses liens dans dream_tags grâce à ON DELETE CASCADE. */
export async function deleteDream(db: SQLiteDatabase, id: string): Promise<void> {
  await queueDreamWrite(db, () => db.runAsync('DELETE FROM dreams WHERE id = ?', id));
}

/** Convertit un rêve enregistré en valeurs initiales du formulaire. */
export function dreamToInput(dream: Dream): DreamInput {
  return {
    text: dream.text,
    dreamDate: dream.dreamDate,
    type: dream.type,
    tone: dream.tone,
    clarity: dream.clarity,
    characters: dream.characters,
    tags: dream.tags.map((tag) => tag.label),
  };
}
