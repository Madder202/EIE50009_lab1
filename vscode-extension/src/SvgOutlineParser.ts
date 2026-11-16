import { SaxesParser } from 'saxes';
import { SvgOutlineNode } from './SvgOutlineNode';

/** XML structure and UTF-16 offsets; no SVG shape or attribute whitelist. */
export class SvgOutlineParser {
  parse(source: string, cancelled: () => boolean = () => false): readonly SvgOutlineNode[] {
    const parser = new SaxesParser({ xmlns: false });
    const roots: SvgOutlineNode[] = [];
    const stack: SvgOutlineNode[] = [];
    let start = 0;
    parser.on('error', error => { throw error; });
    parser.on('doctype', () => { throw new Error('DTD is not supported in Outline'); });
    parser.on('opentagstart', () => {
      if (cancelled()) throw new Error('cancelled');
      // Event occurs after the tag name, before attributes: the nearest '<' is
      // this opening tag, never an attribute value, comment or CDATA delimiter.
      start = source.lastIndexOf('<', parser.position - 1);
    });
    parser.on('opentag', tag => {
      const node = new SvgOutlineNode(tag.name, tag.attributes.id, start);
      const parent = stack.at(-1);
      if (parent) parent.append(node); else roots.push(node);
      stack.push(node);
    });
    parser.on('closetag', () => { stack.pop()!.close(parser.position); });
    try {
      parser.write(source).close();
      if (cancelled() || roots.length !== 1 || roots[0]!.tag.split(':').at(-1) !== 'svg') return [];
      return roots;
    } catch {
      // Editing often yields an incomplete XML buffer: publish no partial tree.
      return [];
    }
  }
}
