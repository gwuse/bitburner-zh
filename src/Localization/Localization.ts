/**
 * Bitburner 中文版新增文件：监听界面变化，把文本节点和提示属性换成中文。
 *
 * MutationObserver callbacks run as microtasks, i.e. before the browser paints, so the English text never flashes.
 * React compares against its own virtual DOM and not against the real text, so changing the data of text nodes is safe.
 */
import { translate } from "./translate";

const storageKey = "bitburner-zh:enabled";
const attributes = ["title", "placeholder", "aria-label"];
/** Code, user input and everything that must stay exactly as it is. */
const skipSelector =
  "script, style, noscript, textarea, code, svg, canvas, iframe, .monaco-editor, [contenteditable], [data-no-zh]";

const originalText = new WeakMap<Text, { original: string; translated: string }>();
const originalAttributes = new WeakMap<Element, Record<string, { original: string; translated: string }>>();
/** English texts without a translation, to help translators. See window.bitburnerZh.missing(). */
const missing = new Set<string>();

let enabled = localStorage.getItem(storageKey) !== "0";

function lookup(text: string): string {
  const result = translate(text);
  if (result === text && missing.size < 3000 && /[A-Za-z]{3,}/.test(text)) missing.add(text);
  return result;
}

function translateText(node: Text): void {
  const current = node.data;
  if (originalText.get(node)?.translated === current) return;
  const translated = lookup(current);
  if (translated === current) {
    originalText.delete(node);
    return;
  }
  originalText.set(node, { original: current, translated });
  node.data = translated;
}

function translateAttributes(element: Element): void {
  for (const name of attributes) {
    const current = element.getAttribute(name);
    if (!current) continue;
    const known = originalAttributes.get(element) ?? {};
    if (known[name]?.translated === current) continue;
    const translated = lookup(current);
    if (translated === current) continue;
    originalAttributes.set(element, { ...known, [name]: { original: current, translated } });
    element.setAttribute(name, translated);
  }
}

function forEachNode(root: Node, onText: (node: Text) => void, onElement: (element: Element) => void): void {
  if (root instanceof Text) {
    if (!root.parentElement?.closest(skipSelector)) onText(root);
    return;
  }
  if (!(root instanceof Element) || root.closest(skipSelector)) return;
  onElement(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, (node) =>
    node instanceof Element && node.matches(skipSelector) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  );
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node instanceof Text) onText(node);
    else if (node instanceof Element) onElement(node);
  }
}

const observer = new MutationObserver((mutations) => {
  for (const { type, target, addedNodes } of mutations) {
    if (type === "characterData") forEachNode(target, translateText, translateAttributes);
    else if (type === "attributes") {
      if (target instanceof Element && !target.closest(skipSelector)) translateAttributes(target);
    } else for (const node of addedNodes) forEachNode(node, translateText, translateAttributes);
  }
});

function start(): void {
  document.documentElement.lang = "zh-CN";
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: attributes,
  });
  forEachNode(document.body, translateText, translateAttributes);
}

function stop(): void {
  document.documentElement.lang = "en";
  observer.disconnect();
  forEachNode(
    document.body,
    (node) => {
      const entry = originalText.get(node);
      if (entry?.translated === node.data) node.data = entry.original;
      originalText.delete(node);
    },
    (element) => {
      for (const [name, entry] of Object.entries(originalAttributes.get(element) ?? {})) {
        if (element.getAttribute(name) === entry.translated) element.setAttribute(name, entry.original);
      }
      originalAttributes.delete(element);
    },
  );
}

export const isChineseEnabled = () => enabled;

export function setChineseEnabled(value: boolean): void {
  if (value === enabled) return;
  enabled = value;
  localStorage.setItem(storageKey, value ? "1" : "0");
  if (value) start();
  else stop();
}

export function initLocalization(): void {
  Object.assign(window, { bitburnerZh: { missing: () => [...missing], clearMissing: () => missing.clear() } });
  if (enabled) start();
}
