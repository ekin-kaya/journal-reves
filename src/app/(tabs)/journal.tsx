// src/app/(tabs)/journal.tsx
// Onglet « Journal » : recherche, filtres et liste des rêves enregistrés.

import { Button, Host } from '@expo/ui';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { Text } from 'react-native';

import DreamFilters from '@/components/DreamFilters';
import DreamList from '@/components/DreamList';
import { Screen } from '@/components/Screen';
import { listTags, searchDreams, type DreamFilters as Filters } from '@/data/dream-repository';
import { useTheme } from '@/hooks/use-theme';
import { formatJournalForExport } from '@/lib/dream-export';
import { shareText } from '@/lib/share-text';
import type { Dream, Tag } from '@/types/dream';

export default function JournalScreen() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const [filters, setFilters] = useState<Filters>({});
  const [tags, setTags] = useState<Tag[]>([]);
  const [dreams, setDreams] = useState<Dream[] | null>(null);
  const [searchError, setSearchError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const searchRequest = useRef(0);
  const tagsRequest = useRef(0);

  const loadDreams = useCallback(async () => {
    // Une réponse lente ne doit pas écraser les résultats d'une recherche plus récente.
    const request = ++searchRequest.current;
    try {
      const results = await searchDreams(db, filters);
      if (request === searchRequest.current) {
        setDreams(results);
        setSearchError(false);
      }
    } catch (error) {
      console.error(error);
      if (request === searchRequest.current) {
        setDreams([]);
        setSearchError(true);
      }
    } finally {
      if (request === searchRequest.current) setRefreshing(false);
    }
  }, [db, filters]);

  const loadTags = useCallback(async () => {
    const request = ++tagsRequest.current;
    try {
      const usedTags = await listTags(db);
      if (request !== tagsRequest.current) return;

      setTags(usedTags);
      // Après une modification ou une suppression, un tag peut ne plus être utilisé.
      setFilters((current) => {
        if (current.tagId && !usedTags.some((tag) => tag.id === current.tagId)) {
          return { ...current, tagId: undefined };
        }
        return current;
      });
    } catch (error) {
      console.error(error);
    }
  }, [db]);

  // Recharge les rêves au retour sur l'onglet et à chaque changement de filtre.
  useFocusEffect(
    useCallback(() => {
      void loadDreams();
      return () => {
        searchRequest.current += 1;
      };
    }, [loadDreams]),
  );

  // Les options de tags changent après une écriture, pas à chaque frappe.
  useFocusEffect(
    useCallback(() => {
      void loadTags();
      return () => {
        tagsRequest.current += 1;
      };
    }, [loadTags]),
  );

  let emptyMessage: string | undefined;
  if (searchError) {
    emptyMessage = 'Impossible de charger les rêves. Tire la liste pour réessayer.';
  } else if (dreams === null) {
    emptyMessage = 'Chargement des rêves…';
  } else if (filters.query?.trim() || filters.type || filters.tone || filters.tagId) {
    emptyMessage = 'Aucun rêve ne correspond à la recherche.';
  }

  async function shareJournal() {
    if (sharing) return;
    setSharing(true);
    setShareMessage(null);
    try {
      // L'export inclut tout le journal, même si la liste est filtrée.
      const allDreams = await searchDreams(db);
      if (allDreams.length === 0) {
        setShareMessage('Le journal est vide.');
        return;
      }
      await shareText('Journal de rêves', formatJournalForExport(allDreams));
    } catch (error) {
      console.error(error);
      setShareMessage('Impossible de partager le journal. Réessaie.');
    } finally {
      setSharing(false);
    }
  }

  return (
    <Screen>
      <DreamList
        dreams={dreams ?? []}
        header={
          <>
            <DreamFilters
              value={filters}
              tags={tags}
              onChange={(changes) => setFilters((current) => ({ ...current, ...changes }))}
            />
            <Host matchContents={{ vertical: true }} colorScheme={theme.scheme} style={{ marginTop: 8 }}>
              <Button
                variant="outlined"
                label="Exporter le journal"
                disabled={sharing}
                onPress={shareJournal}
              />
            </Host>
            {shareMessage && (
              <Text accessibilityLiveRegion="polite" style={{ color: theme.textSecondary }}>
                {shareMessage}
              </Text>
            )}
          </>
        }
        emptyMessage={emptyMessage}
        onPressDream={(dream) => {
          router.push({ pathname: '/dream/[id]', params: { id: dream.id } });
        }}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          void loadDreams();
          void loadTags();
        }}
      />
    </Screen>
  );
}
