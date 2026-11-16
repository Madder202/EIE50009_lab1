import * as vscode from 'vscode';

/** Composition root. Providers are added in the following implementation stages. */
export class Extension implements vscode.Disposable {
  readonly #registrations: vscode.Disposable[] = [];
  constructor(context: vscode.ExtensionContext) {
    this.#registrations.push(vscode.commands.registerCommand('eie50009Svg.showStatus', () => {
      void vscode.window.showInformationMessage('SVG Tools: extension activated (scaffold stage).');
    }));
    context.subscriptions.push(this);
  }
  dispose(): void {
    this.#registrations.splice(0).forEach(registration => registration.dispose());
  }
}

export function activate(context: vscode.ExtensionContext): void {
  new Extension(context);
}
