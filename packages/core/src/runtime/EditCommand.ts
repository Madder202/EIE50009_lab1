import type { SvgDocument } from '../domain/SvgDocument.js';
import type { CommandContext } from './CommandContext.js';
import type { PreparedCommand } from '../public/PreparedCommand.js';
export abstract class EditCommand implements PreparedCommand {
    execute(session: CommandContext): string {
        return session.executeEdit(this);
    }
    abstract apply(document: SvgDocument): string;
}
