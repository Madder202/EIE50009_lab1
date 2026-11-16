import { SvgDocumentSymbolProvider } from './SvgDocumentSymbolProvider';
import { SvgFileDecorationProvider } from './SvgFileDecorationProvider';
import * as vscode from 'vscode';

/** Composition root: owns provider registrations and their lifetime. */
export class Extension implements vscode.Disposable {
  readonly #registrations: vscode.Disposable[] = [];
  constructor(context: vscode.ExtensionContext) {
    this.#registrations.push(vscode.languages.registerDocumentSymbolProvider(
      { pattern: '**/*.[sS][vV][gG]' }, new SvgDocumentSymbolProvider(), { label: 'SVG Tools' },
    ));
    const decorations = new SvgFileDecorationProvider();
    this.#registrations.push(decorations, vscode.window.registerFileDecorationProvider(decorations));
    this.#registrations.push(vscode.commands.registerCommand('eie50009Svg.showStatus', () => {
      void vscode.window.showInformationMessage('SVG Tools: extension activated; SVG Explorer badges and native Outline enabled.');
    }));
    context.subscriptions.push(this);
  }
  dispose(): void {
    this.#registrations.splice(0).reverse().forEach(registration => registration.dispose());
  }
}

export function activate(context: vscode.ExtensionContext): void {
  new Extension(context);
}
