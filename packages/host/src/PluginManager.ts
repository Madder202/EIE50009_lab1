import { ExtensionRegistry } from '@svgframe/core';
import type { Plugin, PluginActivationContext, ShapeProvider, Command, TreeDecorator, AttributeHandler } from '@svgframe/core';
import { ContributionSet } from './ContributionSet.js';
import { PluginManifest } from './PluginManifest.js';
import { FrozenOptions } from './FrozenOptions.js';
/** Both assembly methods end here. Only registry.stage can publish contributions. */
export class PluginManager {
    readonly #activeNames = new Set<string>();
    constructor(private readonly registry: ExtensionRegistry) {
    }
    static reason(error: unknown): string {
        return String(error instanceof Error ? error.message : error).replace(/[\r\n]+/g, ' ');
    }
    static failure(name: string, error: unknown): string {
        return `error: plugin failed to activate: ${name} (${this.reason(error)})`;
    }
    activate(source: unknown, definition: unknown, options: unknown = {}, reference = 'unknown'): string | undefined {
        let name = reference;
        let registrationFailure: unknown;
        let mismatch: string | undefined;
        try {
            const manifest = new PluginManifest(source);
            name = manifest.name;
            const frozen = FrozenOptions.copy(options);
            this.registry.stage(registration => {
                const actual = new ContributionSet();
                const record = <T extends {
                    readonly name: string;
                }>(category: 'shapes' | 'commands' | 'decorators' | 'attributes', value: T, register: (value: T) => void): void => {
                    try {
                        register(value);
                        actual.add(category, value.name);
                    }
                    catch (error) {
                        registrationFailure ??= error;
                        throw error;
                    }
                };
                const context: PluginActivationContext = Object.freeze({
                    options: frozen,
                    shape: (value: ShapeProvider) => record('shapes', value, registration.shape),
                    command: (value: Command) => record('commands', value, registration.command),
                    decorator: (value: TreeDecorator) => record('decorators', value, registration.decorator),
                    attribute: (value: AttributeHandler) => record('attributes', value, registration.attribute),
                });
                const plugin = this.instance(definition);
                const result: unknown = plugin.activate(context);
                if (result !== undefined) {
                    if (result && typeof (result as {
                        then?: unknown;
                    }).then === 'function') {
                        void Promise.resolve(result).catch(() => undefined);
                    }
                    throw new Error('activate must return void synchronously');
                }
                // Core also poisons caught registration failures; retain their precise diagnostic.
                if (registrationFailure) {
                    throw registrationFailure;
                }
                let declared: ContributionSet;
                try {
                    declared = manifest.declared();
                }
                catch {
                    mismatch = `error: plugin manifest mismatch: ${name} (declared: ${manifest.declaredLabel()}, registered: ${actual.label()})`;
                    throw new Error('manifest mismatch');
                }
                if (!declared.equals(actual)) {
                    mismatch = `error: plugin manifest mismatch: ${name} (declared: ${declared.label()}, registered: ${actual.label()})`;
                    throw new Error('manifest mismatch');
                }
                if (this.#activeNames.has(name)) {
                    throw new Error('duplicate plugin name');
                }
            });
            this.#activeNames.add(name);
            return undefined;
        }
        catch (error) {
            const reason = PluginManager.reason(registrationFailure ?? error);
            if (/^duplicate registration: (shapes|commands|decorators|attributes)\/\S+$/.test(reason)) {
                return 'error: ' + reason;
            }
            return mismatch ?? PluginManager.failure(name, registrationFailure ?? error);
        }
    }
    private instance(definition: unknown): Plugin {
        const instance: unknown = typeof definition === 'function' ? Reflect.construct(definition, []) : definition;
        if (instance && typeof (instance as {
            then?: unknown;
        }).then === 'function') {
            void Promise.resolve(instance).catch(() => undefined);
            throw new Error('default export must be a plugin class or instance');
        }
        if (!instance || typeof (instance as Plugin).activate !== 'function') {
            throw new Error('default export must be a plugin class or instance');
        }
        return instance as Plugin;
    }
}
