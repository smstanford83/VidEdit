import { app } from 'electron';
import path from 'path';
import fs from 'fs/promises';

const MAX_RECENTS = 10;

function recentsFilePath(): string {
  return path.join(app.getPath('userData'), 'recent-projects.json');
}

export async function getRecentProjects(): Promise<string[]> {
  try {
    const contents = await fs.readFile(recentsFilePath(), 'utf-8');
    const parsed = JSON.parse(contents);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function addRecentProject(filePath: string): Promise<string[]> {
  const existing = await getRecentProjects();
  const updated = [filePath, ...existing.filter((p) => p !== filePath)].slice(0, MAX_RECENTS);
  await fs.writeFile(recentsFilePath(), JSON.stringify(updated, null, 2), 'utf-8');
  return updated;
}
