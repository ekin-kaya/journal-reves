// Ouvre le menu de partage du téléphone avec le texte préparé.

import { Share } from 'react-native';

export async function shareText(title: string, text: string): Promise<void> {
  await Share.share({ title, message: text }, { dialogTitle: title });
}
