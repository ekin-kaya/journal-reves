// Télécharge une copie texte du rêve ou du journal dans le navigateur.

export async function shareText(title: string, text: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${title}.txt`;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    // Laisse au navigateur le temps de démarrer le téléchargement.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
