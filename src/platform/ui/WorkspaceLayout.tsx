import type { ReactNode } from 'react';
import { tokens } from '../tokens';
import { WorkspaceSidebar } from './WorkspaceSidebar';

export function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        display: 'flex',
        height: '100vh',
        width: '100%',
        overflow: 'hidden',
        backgroundColor: tokens.colors.surface.white,
      }}
    >
      <WorkspaceSidebar />
      <main
        style={{
          flex: 1,
          minWidth: 0,
          height: '100%',
          overflowY: 'auto',
          padding: tokens.spacing[6],
          boxSizing: 'border-box',
        }}
      >
        {children}
      </main>
    </div>
  );
}
