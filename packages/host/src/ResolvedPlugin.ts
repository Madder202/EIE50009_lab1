export class ResolvedPlugin {
    constructor(private readonly entry: string, private readonly manifest: string) {
    }
    get entryUrl(): string {
        return this.entry;
    }
    get manifestFile(): string {
        return this.manifest;
    }
}
