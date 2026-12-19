import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

const DEFAULT_WORKSPACE_PATH = path.resolve(process.cwd(), '.folio-data', 'workspace.json');

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateWorkspaceState(raw) {
  if (!isPlainObject(raw)) {
    return { valid: false, error: 'Workspace state must be a JSON object.' };
  }
  if (!Array.isArray(raw.files) || raw.files.some((f) => !isPlainObject(f) || typeof f.id !== 'string' || typeof f.title !== 'string')) {
    return { valid: false, error: 'Workspace files must be an array of manuscripts with string id and title.' };
  }
  if (!Array.isArray(raw.folders) || raw.folders.some((f) => !isPlainObject(f) || typeof f.id !== 'string' || typeof f.name !== 'string')) {
    return { valid: false, error: 'Workspace folders must be an array of folders with string id and name.' };
  }
  if (!Array.isArray(raw.citations) || raw.citations.some((c) => !isPlainObject(c) || typeof c.id !== 'string' || typeof c.title !== 'string')) {
    return { valid: false, error: 'Workspace citations must be an array of citations with string id and title.' };
  }
  if (!Array.isArray(raw.citationLists) || raw.citationLists.some((name) => typeof name !== 'string')) {
    return { valid: false, error: 'Workspace citationLists must be an array of strings.' };
  }
  if (typeof raw.activeDocId !== 'string' || (raw.files.length > 0 && !raw.activeDocId.trim())) {
    return { valid: false, error: 'Workspace activeDocId must be a non-empty string when files are present.' };
  }
  if (
    !isPlainObject(raw.settings) ||
    typeof raw.settings.defaultStyle !== 'string' ||
    typeof raw.settings.mendeleyConnected !== 'boolean'
  ) {
    return { valid: false, error: 'Workspace settings must include string defaultStyle and boolean mendeleyConnected.' };
  }
  return {
    valid: true,
    state: {
      files: raw.files,
      folders: raw.folders,
      citations: raw.citations,
      citationLists: raw.citationLists,
      activeDocId: raw.activeDocId,
      settings: {
        defaultStyle: raw.settings.defaultStyle,
        mendeleyConnected: raw.settings.mendeleyConnected,
      },
    },
  };
}

export function createWorkspaceStore(filePath = DEFAULT_WORKSPACE_PATH) {
  const resolvedPath = path.resolve(filePath);

  async function read() {
    try {
      const raw = await readFile(resolvedPath, 'utf8');
      const parsed = JSON.parse(raw);
      if (!isPlainObject(parsed) || !('state' in parsed)) {
        return null;
      }
      const checked = validateWorkspaceState(parsed.state);
      if (!checked.valid) {
        return null;
      }
      return {
        state: checked.state,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      };
    } catch (err) {
      if (err && typeof err === 'object' && 'code' in err && err.code === 'ENOENT') {
        return null;
      }
      throw err;
    }
  }

  async function write(rawState) {
    const checked = validateWorkspaceState(rawState);
    if (!checked.valid) {
      const error = new Error(checked.error);
      error.statusCode = 400;
      throw error;
    }
    const updatedAt = new Date().toISOString();
    const record = { state: checked.state, updatedAt };
    const dir = path.dirname(resolvedPath);
    await mkdir(dir, { recursive: true });
    const tempPath = `${resolvedPath}.${String(process.pid)}.${String(Date.now())}.${crypto.randomUUID()}.tmp`;
    await writeFile(tempPath, JSON.stringify(record, null, 2), 'utf8');
    await rename(tempPath, resolvedPath);
    return record;
  }

  async function reset() {
    try {
      await unlink(resolvedPath);
    } catch (err) {
      if (!(err && typeof err === 'object' && 'code' in err && err.code === 'ENOENT')) {
        throw err;
      }
    }
    return { ok: true, resetAt: new Date().toISOString() };
  }

  return { read, write, reset, filePath: resolvedPath };
}
