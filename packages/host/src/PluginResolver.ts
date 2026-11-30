import { statSync, existsSync, readFileSync } from 'node:fs';
import { resolve, dirname, join, isAbsolute } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { resolve as resolveImport } from 'import-meta-resolve';
import { PluginNotFoundError } from './PluginNotFoundError.js';
import { ResolvedPlugin } from './ResolvedPlugin.js';
/** Resolve without evaluating: dependency failures can never become top-level not-found errors. */
export class PluginResolver {
    resolve(reference: string, configFile: string): ResolvedPlugin {
        const parent = pathToFileURL(resolve(configFile));
        let entry: string;
        const isPath = reference.startsWith('.') || isAbsolute(reference) || reference.startsWith('file:');
        try {
            if (isPath) {
                const target = reference.startsWith('file:') ? fileURLToPath(reference) : resolve(dirname(configFile), reference);
                if (statSync(target).isDirectory()) {
                    // Package self-resolution applies ESM exports even for a relative directory.
                    const manifestFile = join(target, 'package.json');
                    const metadata = JSON.parse(readFileSync(manifestFile, 'utf8')) as Record<string, unknown>;
                    if (typeof metadata.name === 'string' && metadata.exports !== undefined && metadata.exports !== null) {
                        entry = resolveImport(metadata.name, pathToFileURL(manifestFile).href);
                    }
                    else {
                        entry = pathToFileURL(createRequire(parent).resolve(target)).href;
                    }
                }
                else {
                    entry = reference.startsWith('file:') ? reference : pathToFileURL(target).href;
                }
            }
            else {
                entry = resolveImport(reference, parent.href);
            }
            if (!entry.startsWith('file:')) {
                throw new Error('plugin entry must be a file module');
            }
            if (!statSync(fileURLToPath(entry)).isFile()) {
                throw new PluginNotFoundError();
            }
        }
        catch (error) {
            if (error instanceof PluginNotFoundError) {
                throw error;
            }
            if (['ENOENT', 'ENOTDIR', 'MODULE_NOT_FOUND', 'ERR_MODULE_NOT_FOUND'].includes((error as NodeJS.ErrnoException).code ?? '')) {
                throw new PluginNotFoundError();
            }
            throw error;
        }
        let directory = dirname(fileURLToPath(entry));
        for (;;) {
            const manifest = join(directory, 'package.json');
            if (existsSync(manifest)) {
                return new ResolvedPlugin(entry, manifest);
            }
            const parentDirectory = dirname(directory);
            if (parentDirectory === directory) {
                throw new Error('plugin package.json not found');
            }
            directory = parentDirectory;
        }
    }
}
