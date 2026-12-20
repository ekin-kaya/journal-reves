// Écran de modification et de suppression d'un rêve ouvert depuis le Journal.

import { Button, Column, Host } from '@expo/ui';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import DreamForm from '@/components/DreamForm';
import { deleteDream, dreamToInput, getDream, updateDream } from '@/data/dream-repository';
import { useTheme } from '@/hooks/use-theme';
import { formatDreamForExport } from '@/lib/dream-export';
import { shareText } from '@/lib/share-text';
import type { Dream } from '@/types/dream';

function returnToJournal() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/journal');
  }
}

export default function EditDreamScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  // Chaque rêve ouvre un formulaire neuf avec ses propres valeurs initiales.
  return <DreamEditor key={id} id={id} />;
}

function DreamEditor({ id }: { id: string }) {
  const db = useSQLiteContext();
  const theme = useTheme();
  const [dream, setDream] = useState<Dream | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState(false);
  const [writing, setWriting] = useState(false);
  const writingRef = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    let active = true;
    mounted.current = true;

    async function loadDream() {
      try {
        const found = await getDream(db, id);
        if (!active) return;

        if (found) setDream(found);
        else setLoadError('Ce rêve est introuvable.');
      } catch (error) {
        console.error(error);
        if (active) setLoadError('Impossible de charger ce rêve.');
      }
    }

    void loadDream();
    return () => {
      active = false;
      mounted.current = false;
    };
  }, [db, id]);

  // Évite deux écritures à la suite d'appuis rapides et attend le résultat avant de revenir.
  async function writeAndReturn(write: () => Promise<void>) {
    if (writingRef.current) return;

    writingRef.current = true;
    setWriting(true);
    try {
      await write();
      if (mounted.current) returnToJournal();
    } finally {
      writingRef.current = false;
      if (mounted.current) setWriting(false);
    }
  }

  async function handleDelete() {
    setDeleteError(false);
    try {
      await writeAndReturn(() => deleteDream(db, id));
    } catch (error) {
      console.error(error);
      if (mounted.current) setDeleteError(true);
    }
  }

  async function shareDream(savedDream: Dream) {
    if (sharing) return;
    setSharing(true);
    setShareError(false);
    try {
      await shareText('Rêve', formatDreamForExport(savedDream));
    } catch (error) {
      console.error(error);
      if (mounted.current) setShareError(true);
    } finally {
      if (mounted.current) setSharing(false);
    }
  }

  return (
    <SafeAreaView
      edges={['left', 'right', 'bottom']}
      style={[styles.screen, { backgroundColor: theme.background }]}>
      {dream ? (
        <>
          <DreamForm
            initialValue={dreamToInput(dream)}
            submitLabel="Enregistrer les modifications"
            submitDisabled={confirmDelete || writing || sharing}
            onSubmit={(input) => writeAndReturn(() => updateDream(db, id, input))}
          />
          <View style={[styles.actions, { borderTopColor: theme.backgroundSelected }]}>
            {confirmDelete && (
              <Text accessibilityLiveRegion="polite" style={{ color: theme.text }}>
                Supprimer ce rêve définitivement ?
              </Text>
            )}
            {deleteError && (
              <Text accessibilityRole="alert" style={{ color: theme.error }}>
                La suppression a échoué. Réessaie.
              </Text>
            )}
            {shareError && (
              <Text accessibilityRole="alert" style={{ color: theme.error }}>
                Impossible de partager le rêve. Réessaie.
              </Text>
            )}
            <Host matchContents={{ vertical: true }} colorScheme={theme.scheme}>
              {confirmDelete ? (
                <Column spacing={4}>
                  <Button
                    variant="text"
                    label="Annuler"
                    disabled={writing}
                    onPress={() => {
                      setConfirmDelete(false);
                      setDeleteError(false);
                    }}
                  />
                  <Button
                    variant="outlined"
                    label={writing ? 'Suppression…' : 'Confirmer la suppression'}
                    disabled={writing}
                    onPress={handleDelete}
                  />
                </Column>
              ) : (
                <Column spacing={4}>
                  <Button
                    variant="text"
                    label="Partager le rêve"
                    disabled={writing || sharing}
                    onPress={() => shareDream(dream)}
                  />
                  <Button
                    variant="outlined"
                    label="Supprimer le rêve"
                    disabled={writing || sharing}
                    onPress={() => {
                      setShareError(false);
                      setConfirmDelete(true);
                    }}
                  />
                </Column>
              )}
            </Host>
          </View>
        </>
      ) : (
        <View style={styles.status}>
          <Text accessibilityLiveRegion="polite" style={{ color: theme.text }}>
            {loadError ?? 'Chargement du rêve…'}
          </Text>
          {loadError && (
            <Host matchContents={{ vertical: true }} colorScheme={theme.scheme}>
              <Button label="Retour au Journal" onPress={returnToJournal} />
            </Host>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  status: { flex: 1, justifyContent: 'center', padding: 16, gap: 12 },
  actions: { paddingHorizontal: 16, paddingVertical: 8, gap: 8, borderTopWidth: 1 },
});
