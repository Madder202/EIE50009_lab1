import { SyncContract } from './SyncContract.js';
import type { CommandToken } from './CommandToken.js';
import type { EditorSession } from './EditorSession.js';
import { ExtensionRegistry } from './ExtensionRegistry.js';
import { CommandContext } from './CommandContext.js';
export class CommandDispatcher {
    constructor(private readonly registry: ExtensionRegistry, private readonly cwd = '.') {
    }
    dispatch(tokens: readonly CommandToken[], session: EditorSession): string | undefined {
        if (!tokens.length) {
            return undefined;
        }
        const registration = this.registry.command(tokens[0]!.value);
        if (!registration) {
            throw new Error('unknown command: ' + tokens[0]!.value);
        }
        const prepared = registration.prepare(Object.freeze(tokens.slice(1)));
        if (SyncContract.isPromise(prepared) || !prepared || typeof prepared.execute !== 'function') {
            throw new Error('invalid prepared command');
        }
        if (registration.requiresDocument) {
            session.document();
        }
        const context = new CommandContext(session, registration.effect, this.cwd);
        try {
            const result = session.runCommand(() => prepared.execute(context));
            if (typeof result !== 'string') {
                throw new Error('invalid command result');
            }
            return [result, ...session.drainDiagnostics()].join('\n');
        }
        finally {
            context.close();
        }
    }
    help(): string {
        return ['Available commands:', ...this.registry.commands().map(c => '  ' + c.syntax),
            'Create parameters (after type and id):', ...this.registry.shapes().map(s => '  ' + s.syntax),
            'All types support: in <containerId>', 'EOF exits the editor.'].join('\n');
    }
}
