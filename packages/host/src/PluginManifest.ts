import { ContributionSet } from './ContributionSet.js';
export class PluginManifest {
    readonly #name: string;
    readonly #contributes: unknown;
    constructor(source: unknown) {
        if (!source || typeof source !== 'object' || Array.isArray(source)) {
            throw new Error('invalid plugin package.json');
        }
        const data = source as Record<string, unknown>;
        if (typeof data.name !== 'string' || !data.name || /\s/.test(data.name)) {
            throw new Error('invalid plugin name');
        }
        this.#name = data.name;
        this.#contributes = data.contributes;
    }
    get name(): string {
        return this.#name;
    }
    declared(): ContributionSet {
        return ContributionSet.declared(this.#contributes);
    }
    declaredLabel(): string {
        try {
            return this.declared().label();
        }
        catch {
            return '<invalid contributes>';
        }
    }
}
