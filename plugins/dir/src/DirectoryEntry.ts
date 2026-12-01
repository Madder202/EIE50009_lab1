export type EntryKind = 'directory' | 'file' | 'other';
export class DirectoryEntry {
    constructor(private readonly entryName: string, private readonly entryKind: EntryKind) {}
    get name(): string { return this.entryName; }
    get kind(): EntryKind { return this.entryKind; }
}
