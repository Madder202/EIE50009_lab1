import { ExtensionRegistry, ShapeRegistry, AttributeRouter, DocumentEvents, SvgCodec, TextDocumentDisplay, CommandDispatcher, EditorSession, ContainerShape } from '@svgframe/core';
import type { SvgDocument, DocumentStore, DocumentServices, RegistrationContext } from '@svgframe/core';
import { BuiltinShapes, BuiltinCommands } from '@svgframe/builtins';
/** The only composition root; optional registrations use exactly the public contracts. */
export class Runtime {
    readonly #registry = new ExtensionRegistry();
    readonly #shapes = new ShapeRegistry(this.#registry);
    readonly #attributes = new AttributeRouter(this.#registry);
    readonly #events = new DocumentEvents(this.#registry);
    readonly #codec: SvgCodec;
    readonly #dispatcher: CommandDispatcher;
    readonly #session: EditorSession;
    constructor(store?: DocumentStore, cwd = '.', activate?: (context: RegistrationContext) => void) {
        const services: DocumentServices = Object.freeze({
            createGroup: (id: string) => {
                const shape = this.#shapes.create('g', id, []);
                if (!(shape instanceof ContainerShape)) {
                    throw new Error('group provider must create a container');
                }
                return shape;
            },
            setAttribute: (document: SvgDocument, id: string, attr: string, value: string) => this.#attributes.set(document, id, attr, value),
        });
        this.#codec = new SvgCodec(this.#shapes, services);
        const display = new TextDocumentDisplay(this.#registry);
        this.#dispatcher = new CommandDispatcher(this.#registry, cwd);
        this.#registry.stage(context => {
            BuiltinShapes.register(context);
            BuiltinCommands.register(context, this.#shapes, display, () => this.#dispatcher.help());
        });
        if (activate) {
            this.#registry.stage(activate);
        }
        this.#session = new EditorSession(store, this.#codec, services, this.#events);
    }
    get registry(): ExtensionRegistry {
        return this.#registry;
    }
    get shapes(): ShapeRegistry {
        return this.#shapes;
    }
    get codec(): SvgCodec {
        return this.#codec;
    }
    get dispatcher(): CommandDispatcher {
        return this.#dispatcher;
    }
    get session(): EditorSession {
        return this.#session;
    }
}
