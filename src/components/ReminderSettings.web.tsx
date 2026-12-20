// Indique où régler les rappels depuis la version web.

import { Text } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export default function ReminderSettings() {
  const theme = useTheme();
  return (
    <Text style={{ padding: 16, color: theme.text }}>
      Ouvre le journal sur ton téléphone pour programmer un rappel.
    </Text>
  );
}
