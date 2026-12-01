import type { DirectoryEntry } from './DirectoryEntry.js';
export interface DirectoryReader { read(path: string): readonly DirectoryEntry[]; }
