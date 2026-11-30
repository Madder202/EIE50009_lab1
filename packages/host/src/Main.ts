import { resolve } from 'node:path';
import type { CodePlugin } from './CodePlugin.js';
import { CodeAssembly } from './CodeAssembly.js';
import { ConfigAssembly } from './ConfigAssembly.js';
import { PluginManager } from './PluginManager.js';
import { Runtime } from './Runtime.js';
import { NodeDocumentStore } from './NodeDocumentStore.js';
import { createInterface } from 'node:readline';
import { stdin, stdout } from 'node:process';
import { Repl } from './Repl.js';
export class Main {
    static async run(args: readonly string[] = process.argv.slice(2), plugins: readonly CodePlugin[] = []): Promise<void> {
        const runtime = new Runtime(new NodeDocumentStore(), process.cwd());
        const manager = new PluginManager(runtime.registry);
        let errors: readonly string[];
        if (args.length === 2 && args[0] === '--config') {
            errors = await new ConfigAssembly(manager).load(args[1]!);
        }
        else if (args.length) {
            errors = ['error: invalid plugin config'];
        }
        else if (plugins.length) {
            errors = new CodeAssembly(manager).load(plugins);
        }
        else {
            errors = await new ConfigAssembly(manager).load(resolve(process.cwd(), 'plugins.config.json'), true);
        }
        for (const error of errors)
            stdout.write(error + '\n');
        const repl = new Repl(runtime.dispatcher, runtime.session);
        const input = createInterface({ input: stdin, output: stdout, terminal: Boolean(stdin.isTTY && stdout.isTTY) });
        stdout.write("svg-editor 0.1 — type 'help' for commands\n");
        input.setPrompt('svg> ');
        input.prompt();
        input.on('line', line => {
            const result = repl.evaluate(line);
            if (result !== undefined) {
                stdout.write(result + '\n');
            }
            input.prompt();
        });
        input.on('close', () => {
            stdout.write('\n');
        });
    }
}
