import type { EditorSession } from './EditorSession.js';
import type { Command } from '../public/Command.js';
import type { EditCommand } from './EditCommand.js';
import type { SvgDocument } from '../domain/SvgDocument.js';
/** A command receives capabilities, never the mutable session or history. */
export class CommandContext {
    #open = true;
    #used = false;
    constructor(private readonly session: EditorSession, private readonly effect: Command['effect'], private readonly directory: string) {
    }
    get cwd(): string {
        this.check();
        return this.directory;
    }
    document(): SvgDocument {
        this.check();
        return this.session.document();
    }
    executeEdit(command: EditCommand): string {
        this.allow('edit');
        return this.session.executeEdit(command);
    }
    initialize(w: number, h: number): void {
        this.allow('document');
        this.session.initialize(w, h);
    }
    read(path: string): string {
        this.allow('document');
        return this.session.read(path);
    }
    save(path?: string): string {
        this.allow('document');
        return this.session.save(path);
    }
    canvas(w?: number, h?: number): string {
        if (w === undefined && h === undefined) {
            this.check();
        }
        else {
            this.allow('document');
        }
        return this.session.canvas(w, h);
    }
    undo(): string {
        this.allow('history');
        return this.session.undo();
    }
    redo(): string {
        this.allow('history');
        return this.session.redo();
    }
    close(): void {
        this.#open = false;
    }
    private check(): void {
        if (!this.#open) {
            throw new Error('command context is closed');
        }
    }
    private allow(effect: Command['effect']): void {
        this.check();
        if (this.effect !== effect) {
            throw new Error('command effect does not permit ' + effect);
        }
        if (this.#used) {
            throw new Error('one mutation request per command');
        }
        this.#used = true;
    }
}
