import { SyncContract } from './SyncContract.js';
import type { DocumentServices } from '../public/DocumentServices.js';
import type { DocumentEvent } from '../public/DocumentEvent.js';
import type { DocumentSnapshot } from '../public/DocumentSnapshot.js';
import { DocumentEvents } from './DocumentEvents.js';
import type { DocumentStore } from '../public/DocumentStore.js';
import type { DocumentCodec } from '../public/DocumentCodec.js';
import { SvgDocument } from '../domain/SvgDocument.js';
import { History } from './History.js';
import { HistoryEntry } from './HistoryEntry.js';
import type { EditCommand } from './EditCommand.js';
import type { HistoryTransition } from './HistoryTransition.js';
export class EditorSession {
    #document: SvgDocument | undefined;
    #history = History.barrier();
    #readPath: string | undefined;
    #diagnostics: string[] = [];
    #pending: {
        type: DocumentEvent['type'];
        before: DocumentSnapshot | null;
        after: DocumentSnapshot;
    }[] | undefined;
    constructor(private readonly store?: DocumentStore, private readonly codec?: DocumentCodec, private readonly services?: DocumentServices, private readonly events?: DocumentEvents) {
    }
    drainDiagnostics(): readonly string[] {
        const result = this.#diagnostics;
        this.#diagnostics = [];
        return result;
    }
    private snapshot(): DocumentSnapshot | null {
        return this.#document && this.events ? this.events.snapshot(this.#document) : null;
    }
    private notify(type: DocumentEvent['type'], before: DocumentSnapshot | null): void {
        if (this.events && this.#document) {
            const after = this.events.snapshot(this.#document);
            if (this.#pending) {
                this.#pending.push({ type, before, after });
            }
            else {
                this.#diagnostics.push(...this.events.publish(type, before, after));
            }
        }
    }
    runCommand(operation: () => string): string {
        if (this.#pending) {
            throw new Error('nested command execution');
        }
        const document = this.#document, history = this.#history, path = this.#readPath;
        const diagnostics = [...this.#diagnostics];
        this.#pending = [];
        let result: string;
        try {
            result = operation();
            if (SyncContract.isPromise(result) || typeof result !== 'string') {
                throw new Error('invalid command result');
            }
        }
        catch (error) {
            this.#document = document;
            this.#history = history;
            this.#readPath = path;
            this.#diagnostics = diagnostics;
            this.#pending = undefined;
            throw error;
        }
        const events = this.#pending;
        this.#pending = undefined;
        if (this.events) {
            for (const event of events)
                this.#diagnostics.push(...this.events.publish(event.type, event.before, event.after));
        }
        return result;
    }
    read(path: string): string {
        if (!this.store || !this.codec) {
            throw new Error('document IO is not configured');
        }
        const before = this.snapshot();
        const source = this.store.read(path);
        let decoded: ReturnType<DocumentCodec['decode']>;
        try {
            decoded = this.codec.decode(source);
        }
        catch (error) {
            throw new Error('invalid SVG: ' + (error instanceof Error ? error.message : String(error)));
        }
        const history = History.barrier();
        const message = [...decoded.warnings, `read ${path} (${decoded.document.size} elements)`].join('\n');
        this.#document = decoded.document;
        this.#history = history;
        this.#readPath = path;
        this.notify('read', before);
        return message;
    }
    save(path?: string): string {
        const document = this.document();
        const target = path ?? this.#readPath;
        if (!target) {
            throw new Error('no default path. use save <file.svg>');
        }
        if (!this.store || !this.codec) {
            throw new Error('document IO is not configured');
        }
        const before = this.snapshot();
        const content = this.codec.encode(document);
        const history = History.barrier();
        const message = `saved to ${target} (${document.size} elements)`;
        this.store.write(target, content);
        this.#history = history;
        this.notify('save', before);
        return message;
    }
    canvas(width?: number, height?: number): string {
        const document = this.document();
        if (width === undefined && height === undefined) {
            return `canvas ${document.width}x${document.height}`;
        }
        if (width === undefined || height === undefined) {
            throw new Error('usage: canvas [w h]');
        }
        const before = this.snapshot();
        const candidate = document.clone();
        candidate.resize(width, height);
        const history = History.barrier();
        this.#document = candidate;
        this.#history = history;
        this.notify('canvas', before);
        return `canvas ${width}x${height} resized`;
    }
    initialize(width: number, height: number): void {
        const before = this.snapshot();
        const candidate = new SvgDocument(width, height, this.services);
        const history = History.barrier();
        this.#document = candidate;
        this.#history = history;
        this.#readPath = undefined;
        this.notify('init', before);
    }
    document(): SvgDocument {
        if (!this.#document) {
            throw new Error("no document. use 'init' or 'read' first");
        }
        return this.#document.clone();
    }
    executeEdit(command: EditCommand): string {
        const before = this.document();
        const candidate = before.clone();
        const snapshot = this.snapshot();
        const summary = candidate.transaction(draft => command.apply(draft));
        if (SyncContract.isPromise(summary) || typeof summary !== 'string') {
            throw new Error('invalid edit summary');
        }
        const history = this.#history.record(new HistoryEntry(before, candidate, summary));
        // All fallible work is complete. Publish document and history together.
        this.#document = candidate;
        this.#history = history;
        this.notify('edit', snapshot);
        return summary;
    }
    undo(): string {
        this.document();
        return this.publish(this.#history.undo(), 'undo');
    }
    redo(): string {
        this.document();
        return this.publish(this.#history.redo(), 'redo');
    }
    private publish(transition: HistoryTransition, type: 'undo' | 'redo'): string {
        const before = this.snapshot();
        this.#document = transition.document;
        this.#history = transition.history;
        this.notify(type, before);
        return transition.message;
    }
}
