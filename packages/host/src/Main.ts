import { Runtime } from './Runtime.js';
import { NodeDocumentStore } from './NodeDocumentStore.js';
import { createInterface } from 'node:readline';
import { stdin, stdout } from 'node:process';
import { Repl } from './Repl.js';
export class Main {
    static run(): void {
        const runtime = new Runtime(new NodeDocumentStore(), process.cwd());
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
