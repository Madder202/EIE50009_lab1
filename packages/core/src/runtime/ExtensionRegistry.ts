import { SyncContract } from './SyncContract.js';
import type { ShapeProvider } from '../public/ShapeProvider.js';
import type { Command } from '../public/Command.js';
import type { AttributeHandler } from '../public/AttributeHandler.js';
import type { TreeDecorator } from '../public/TreeDecorator.js';
import type { RegistrationContext } from '../public/RegistrationContext.js';
export class ExtensionRegistry {
    #shapes = new Map<string, ShapeProvider>();
    #commands = new Map<string, Command>();
    #attributes = new Map<string, AttributeHandler>();
    #decorators = new Map<string, TreeDecorator>();
    #staging = false;
    #disabled = new Set<string>();
    stage(activate: (context: RegistrationContext) => void): void {
        if (this.#staging) {
            throw new Error('nested registration transaction');
        }
        this.#staging = true;
        let failed = false;
        const guard = (action: () => void): void => {
            try {
                if (!open) {
                    throw new Error('registration context is closed');
                }
                action();
            }
            catch (error) {
                failed = true;
                throw error;
            }
        };
        const shapes = new Map(this.#shapes), commands = new Map(this.#commands);
        const attributes = new Map(this.#attributes), decorators = new Map(this.#decorators);
        let open = true;
        const add = <T extends {
            readonly name: string;
        }>(category: string, map: Map<string, T>, value: T, methods: readonly string[]): void => {
            if (!open) {
                throw new Error('registration context is closed');
            }
            if (!value || typeof value.name !== 'string' || !value.name.trim() || /\s/.test(value.name)) {
                throw new Error('invalid registration: ' + category);
            }
            if (map.has(value.name)) {
                throw new Error(`duplicate registration: ${category}/${value.name}`);
            }
            for (const method of methods)
                if (typeof (value as unknown as Record<string, unknown>)[method] !== 'function') {
                    throw new Error(`invalid registration contract: ${category}/${value.name}`);
                }
            map.set(value.name, value);
        };
        const context: RegistrationContext = Object.freeze({
            shape: (value: ShapeProvider) => guard(() => {
                if (typeof value?.syntax !== 'string') {
                    throw new Error('invalid shape syntax');
                }
                add('shapes', shapes, value, ['create', 'read']);
            }),
            command: (value: Command) => guard(() => {
                if (!value || typeof value.syntax !== 'string' || typeof value.requiresDocument !== 'boolean' || !['query', 'edit', 'document', 'history'].includes(value.effect)) {
                    throw new Error('invalid command metadata');
                }
                add('commands', commands, value, ['prepare']);
            }),
            attribute: (value: AttributeHandler) => guard(() => add('attributes', attributes, value, ['handles', 'apply'])),
            decorator: (value: TreeDecorator) => guard(() => {
                if (value.onDocumentEvent !== undefined && typeof value.onDocumentEvent !== 'function') {
                    throw new Error('invalid observer contract');
                }
                add('decorators', decorators, value, ['decorate']);
            }),
        });
        try {
            const result: unknown = activate(context);
            if (SyncContract.isPromise(result)) {
                throw new Error('activation must be synchronous');
            }
            if (failed) {
                throw new Error('registration transaction contains a failed registration');
            }
            this.#shapes = shapes;
            this.#commands = commands;
            this.#attributes = attributes;
            this.#decorators = decorators;
        }
        finally {
            open = false;
            this.#staging = false;
        }
    }
    shape(name: string): ShapeProvider | undefined {
        return this.#shapes.get(name);
    }
    command(name: string): Command | undefined {
        return this.#commands.get(name);
    }
    shapes(): readonly ShapeProvider[] {
        return [...this.#shapes.values()];
    }
    commands(): readonly Command[] {
        return [...this.#commands.values()];
    }
    attributes(): readonly AttributeHandler[] {
        return [...this.#attributes.values()];
    }
    decorators(): readonly TreeDecorator[] {
        return [...this.#decorators.values()].filter(d => !this.#disabled.has(d.name));
    }
    disableDecorator(name: string): void {
        this.#disabled.add(name);
    }
}
