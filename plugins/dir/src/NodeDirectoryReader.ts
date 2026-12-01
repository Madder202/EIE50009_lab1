import { readdirSync } from 'node:fs';
import type { DirectoryReader } from './DirectoryReader.js';
import { DirectoryEntry } from './DirectoryEntry.js';
export class NodeDirectoryReader implements DirectoryReader {
    read(path: string): readonly DirectoryEntry[] {
        return Object.freeze(readdirSync(path, {withFileTypes: true}).map(entry =>
            new DirectoryEntry(entry.name, entry.isSymbolicLink() ? 'other' : entry.isDirectory() ? 'directory' : entry.isFile() ? 'file' : 'other')));
    }
}
