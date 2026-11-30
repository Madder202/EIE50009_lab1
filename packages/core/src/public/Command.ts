import type { CommandToken } from '../runtime/CommandToken.js';
import type { PreparedCommand } from './PreparedCommand.js';
export interface Command {
    readonly name: string;
    readonly syntax: string;
    readonly effect: 'query' | 'edit' | 'document' | 'history';
    readonly requiresDocument: boolean;
    prepare(tokens: readonly CommandToken[]): PreparedCommand;
}
