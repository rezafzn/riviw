export const ROUTES = {
  workspace: '/',
  open: '/open',
  folders: '/folders',
  savedCitations: '/citations',
  citationsTable: '/citations/table',
  citationGroups: '/groups',
  editor: '/editor/:docId',
  citationTable: '/editor/:docId/citations',
  mendeleyCallback: '/oauth/mendeley/callback',
} as const;

export function editorPath(docId: string): string {
  return `/editor/${docId}`;
}

export function citationTablePath(docId: string): string {
  return `/editor/${docId}/citations`;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  if (typeof URL.createObjectURL !== 'function') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
