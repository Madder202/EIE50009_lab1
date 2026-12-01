import type { DirectoryEntry, EntryKind } from './DirectoryEntry.js';
export class DirectoryListing {
    format(entries: readonly DirectoryEntry[]): string {
        const order: Readonly<Record<EntryKind,number>> = {directory:0,file:1,other:2};
        const markers: Readonly<Record<EntryKind,string>> = {directory:'DIR',file:'FILE',other:'OTHER'};
        const sorted = entries.filter(entry => entry.name !== '.' && entry.name !== '..').slice().sort((a,b) =>
            order[a.kind] - order[b.kind] || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
        return sorted.length ? sorted.map(entry => `[${markers[entry.kind]}]  ${entry.name}`).join('\n') : '(empty directory)';
    }
}
