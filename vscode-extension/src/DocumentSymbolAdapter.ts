import * as vscode from 'vscode';
import type { SvgOutlineNode } from './SvgOutlineNode';

export class DocumentSymbolAdapter {
  convert(nodes: readonly SvgOutlineNode[], document: vscode.TextDocument): vscode.DocumentSymbol[] {
    return nodes.map(node => {
      const range = new vscode.Range(document.positionAt(node.start), document.positionAt(node.end));
      const selection = new vscode.Range(document.positionAt(node.selectionStart), document.positionAt(node.selectionEnd));
      const symbol = new vscode.DocumentSymbol(node.name, '', vscode.SymbolKind.Object, range, selection);
      symbol.children = this.convert(node.children(), document);
      return symbol;
    });
  }
}
