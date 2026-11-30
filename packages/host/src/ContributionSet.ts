export type ContributionCategory = 'shapes' | 'commands' | 'decorators' | 'attributes';
export class ContributionSet {
    readonly #names = new Map<ContributionCategory, Set<string>>();
    constructor() {
        for (const category of ContributionSet.categories())
            this.#names.set(category, new Set());
    }
    static categories(): readonly ContributionCategory[] {
        return ['shapes', 'commands', 'decorators', 'attributes'];
    }
    static declared(value: unknown): ContributionSet {
        const result = new ContributionSet();
        if (value === undefined) {
            return result;
        }
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
            throw new Error('invalid contributes');
        }
        for (const [category, names] of Object.entries(value)) {
            if (!ContributionSet.categories().includes(category as ContributionCategory) || !Array.isArray(names)) {
                throw new Error('invalid contributes');
            }
            for (const name of names) {
                if (typeof name !== 'string' || !name || /\s/.test(name)) {
                    throw new Error('invalid contributes');
                }
                result.add(category as ContributionCategory, name);
            }
        }
        return result;
    }
    add(category: ContributionCategory, name: string): void {
        const names = this.#names.get(category)!;
        if (names.has(name)) {
            throw new Error('duplicate contribution declaration');
        }
        names.add(name);
    }
    label(): string {
        return JSON.stringify(Object.fromEntries(ContributionSet.categories().map(category => [category, [...this.#names.get(category)!].sort()])));
    }
    equals(other: ContributionSet): boolean {
        return this.label() === other.label();
    }
}
