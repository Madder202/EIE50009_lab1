import * as vscode from 'vscode';

/** Supplies metadata only; never opens or writes file contents. */
export class SvgFileDecorationProvider implements vscode.FileDecorationProvider, vscode.Disposable {
  readonly #changes = new vscode.EventEmitter<vscode.Uri | vscode.Uri[] | undefined>();
  readonly #watcher: vscode.FileSystemWatcher;
  readonly #subscriptions: vscode.Disposable[];
  #disposed = false;
  readonly onDidChangeFileDecorations = this.#changes.event;

  constructor() {
    // Watch all workspace paths: a directory rename can change descendant URIs.
    this.#watcher = vscode.workspace.createFileSystemWatcher('**/*');
    const refresh = (): void => { if (!this.#disposed) this.#changes.fire(undefined); };
    this.#subscriptions = [
      this.#watcher.onDidCreate(refresh), this.#watcher.onDidDelete(refresh),
      vscode.workspace.onDidCreateFiles(refresh), vscode.workspace.onDidDeleteFiles(refresh),
      vscode.workspace.onDidRenameFiles(refresh),
    ];
  }

  async provideFileDecoration(uri: vscode.Uri, token: vscode.CancellationToken): Promise<vscode.FileDecoration | undefined> {
    if (this.#disposed || token.isCancellationRequested || !uri.path.toLowerCase().endsWith('.svg')) return undefined;
    try {
      const stat = await vscode.workspace.fs.stat(uri);
      if (this.#disposed || token.isCancellationRequested) return undefined;
      // FileType flags permit symbolic links to files; directories never qualify.
      if ((stat.type & vscode.FileType.File) === 0 || (stat.type & vscode.FileType.Directory) !== 0) return undefined;
      const decoration = new vscode.FileDecoration('[]', 'SVG file');
      decoration.propagate = false;
      return decoration;
    } catch {
      // Disappearing files, unavailable providers and permission errors have no badge.
      return undefined;
    }
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#subscriptions.splice(0).forEach(subscription => subscription.dispose());
    this.#watcher.dispose();
    this.#changes.dispose();
  }
}
