export const ROUTES = {
  workspace: '/',
  open: '/open',
  folders: '/folders',
  savedCitations: '/citations',
  citationGroups: '/groups',
  editor: '/editor/:docId',
  citationTable: '/editor/:docId/citations',
} as const;

export function editorPath(docId: string): string {
  return `/editor/${docId}`;
}

export function citationTablePath(docId: string): string {
  return `/editor/${docId}/citations`;
}
