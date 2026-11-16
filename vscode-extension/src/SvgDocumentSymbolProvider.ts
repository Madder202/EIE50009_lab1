import * as vscode from 'vscode';
import { SvgOutlineParser } from './SvgOutlineParser';
import { DocumentSymbolAdapter } from './DocumentSymbolAdapter';

export class SvgDocumentSymbolProvider implements vscode.DocumentSymbolProvider {
  readonly #parser = new SvgOutlineParser();
  readonly #adapter = new DocumentSymbolAdapter();
  provideDocumentSymbols(document: vscode.TextDocument, token: vscode.CancellationToken): vscode.DocumentSymbol[] {
    if (token.isCancellationRequested || !document.uri.path.toLowerCase().endsWith('.svg')) return [];
    const version = document.version;
    try {
      const nodes = this.#parser.parse(document.getText(), () => token.isCancellationRequested);
      if (token.isCancellationRequested || document.version !== version) return [];
      const symbols = this.#adapter.convert(nodes, document);
      // Range conversion must also belong to the same document version.
      if (token.isCancellationRequested || document.version !== version) return [];
      return symbols;
    } catch { return []; }
  }
}
