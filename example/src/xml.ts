/**
 * A tiny, dependency-free XML builder.
 *
 * Deliberately not a general-purpose library: just enough to emit the UBL
 * documents this skill produces, with correct escaping and stable, readable
 * indentation. Kept as its own module so the UBL serializer in `ubl.ts` reads
 * as a structural description of the document, not as string plumbing.
 */

export type XmlAttrs = Record<string, string>;

export interface XmlElement {
  name: string;
  attrs: XmlAttrs;
  /** Leaf text content, or child elements. A node has one or the other. */
  text?: string;
  children: XmlElement[];
}

/** An element with text content, e.g. `<cbc:ID>INV-1</cbc:ID>`. */
export function leaf(name: string, text: string, attrs: XmlAttrs = {}): XmlElement {
  return { name, attrs, text, children: [] };
}

/** A container element holding child elements. Empty children are dropped. */
export function node(
  name: string,
  children: (XmlElement | undefined)[],
  attrs: XmlAttrs = {},
): XmlElement {
  return {
    name,
    attrs,
    children: children.filter((c): c is XmlElement => c !== undefined),
  };
}

function escapeText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(value: string): string {
  return escapeText(value).replace(/"/g, "&quot;");
}

function renderAttrs(attrs: XmlAttrs): string {
  return Object.entries(attrs)
    .map(([key, value]) => ` ${key}="${escapeAttr(value)}"`)
    .join("");
}

function renderElement(el: XmlElement, depth: number): string {
  const pad = "  ".repeat(depth);
  const open = `${el.name}${renderAttrs(el.attrs)}`;

  if (el.text !== undefined) {
    return `${pad}<${open}>${escapeText(el.text)}</${el.name}>`;
  }

  const inner = el.children.map((child) => renderElement(child, depth + 1)).join("\n");
  return `${pad}<${open}>\n${inner}\n${pad}</${el.name}>`;
}

/** Render a document: XML declaration followed by the root element. */
export function renderDocument(root: XmlElement): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n${renderElement(root, 0)}\n`;
}
