// Barre de recherche et sélecteurs de filtres du Journal.

import { Column, Host, Picker, Row, Text, TextInput, useNativeState } from '@expo/ui';

import type { DreamFilters as Filters } from '@/data/dream-repository';
import { useTheme } from '@/hooks/use-theme';
import {
  DREAM_TYPES,
  DREAM_TYPE_LABELS,
  TONES,
  TONE_LABELS,
  type DreamType,
  type Tag,
  type Tone,
} from '@/types/dream';

type Props = {
  value: Filters;
  tags: Tag[];
  /** Chaque contrôle transmet uniquement le critère qu'il modifie. */
  onChange: (changes: Filters) => void;
};

const ALL = '';

export default function DreamFilters({ value, tags, onChange }: Props) {
  const theme = useTheme();
  const query = useNativeState(value.query ?? '');

  return (
    <Host matchContents={{ vertical: true }} colorScheme={theme.scheme} style={{ width: '100%' }}>
      <Column spacing={8} style={{ width: '100%' }}>
        {/* Chaque frappe change les filtres et déclenche la recherche dans le Journal. */}
        <TextInput
          value={query}
          onChangeText={(text) => onChange({ query: text })}
          placeholder="Rechercher : mot-clé, personnage, tag…"
          accessibilityLabel="Rechercher"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          placeholderTextColor={theme.textSecondary}
          style={{
            width: '100%',
            padding: 10,
            borderWidth: 1,
            borderRadius: 8,
            borderColor: theme.textSecondary,
          }}
        />
        <Row alignment="center" spacing={12}>
          <Text>Type</Text>
          <Picker<DreamType | typeof ALL>
            selectedValue={value.type ?? ALL}
            onValueChange={(type) => onChange({ type: type || undefined })}
            accessibilityLabel="Filtrer par type">
            <Picker.Item label="Tous" value={ALL} />
            {DREAM_TYPES.map((type) => (
              <Picker.Item key={type} label={DREAM_TYPE_LABELS[type]} value={type} />
            ))}
          </Picker>
        </Row>
        <Row alignment="center" spacing={12}>
          <Text>Tonalité</Text>
          <Picker<Tone | typeof ALL>
            selectedValue={value.tone ?? ALL}
            onValueChange={(tone) => onChange({ tone: tone || undefined })}
            accessibilityLabel="Filtrer par tonalité">
            <Picker.Item label="Tous" value={ALL} />
            {TONES.map((tone) => (
              <Picker.Item key={tone} label={TONE_LABELS[tone]} value={tone} />
            ))}
          </Picker>
        </Row>
        <Row alignment="center" spacing={12}>
          <Text>Tag</Text>
          <Picker
            selectedValue={value.tagId ?? ALL}
            onValueChange={(tagId) => onChange({ tagId: tagId || undefined })}
            accessibilityLabel="Filtrer par tag">
            <Picker.Item label="Tous" value={ALL} />
            {tags.map((tag) => (
              <Picker.Item key={tag.id} label={`#${tag.label}`} value={tag.id} />
            ))}
          </Picker>
        </Row>
      </Column>
    </Host>
  );
}
