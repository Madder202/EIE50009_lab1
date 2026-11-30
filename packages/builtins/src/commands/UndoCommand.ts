import type { PreparedCommand } from '@svgframe/core';
import type { CommandContext } from '@svgframe/core';
export class UndoCommand implements PreparedCommand {
    constructor(args: readonly string[]) {
        if (args.length) {
            throw new Error('usage: undo');
        }
    }
    execute(session: CommandContext): string {
        return session.undo();
    }
}
