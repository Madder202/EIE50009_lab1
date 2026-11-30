import type { CommandDispatcher } from '@svgframe/core';
import type { EditorSession } from '@svgframe/core';
import { CommandLineParser } from '@svgframe/core';
import { ErrorFormatter } from '@svgframe/core';
export class Repl {
    readonly #parser = new CommandLineParser();
    readonly #errors = new ErrorFormatter();
    constructor(private readonly dispatcher: CommandDispatcher, private readonly session: EditorSession) {
    }
    evaluate(line: string): string | undefined {
        try {
            return this.dispatcher.dispatch(this.#parser.parse(line), this.session);
        }
        catch (error) {
            return this.#errors.format(error);
        }
    }
}
