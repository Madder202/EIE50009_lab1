import type { CommandContext } from '../runtime/CommandContext.js';
export interface PreparedCommand {
    execute(session: CommandContext): string;
}
