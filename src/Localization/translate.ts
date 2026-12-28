/** Bitburner 中文版新增文件：把界面上的英文文本查表换成中文。纯函数，不接触 DOM。 */
import community from "./locales/zh-CN.community.json";
import extra from "./locales/zh-CN.extra.json";

interface Dictionary {
  /** Whole text nodes. Keys have collapsed whitespace. */
  exact: Record<string, string>;
  /** Pieces of a sentence that JSX split into several text nodes. Leading/trailing spaces are significant. */
  fragments: Record<string, string>;
  /** Proper nouns that can appear inside other texts. */
  names: Record<string, string>;
  /** [regex source, regex flags, replacement] */
  patterns: string[][];
}

// Later dictionaries win. Patterns of later dictionaries are tried first.
const dictionaries: Dictionary[] = [community, extra];

const exact = new Map<string, string>();
const fragments = new Map<string, string>();
const names = new Map<string, string>();
for (const dictionary of dictionaries) {
  for (const [key, value] of Object.entries(dictionary.exact)) exact.set(key, value);
  for (const [key, value] of Object.entries(dictionary.fragments)) fragments.set(key, value);
  for (const [key, value] of Object.entries(dictionary.names)) names.set(key, value);
}
const patterns = [...dictionaries]
  .reverse()
  .flatMap((dictionary) => dictionary.patterns)
  .map(([source, flags, replacement]) => ({ regex: new RegExp(source, flags), replacement }));

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// The boundaries protect hostnames, filenames and identifiers. Longest names first, so "Bionic Arms" beats "Arms".
const namesRegex = new RegExp(
  `(?<![A-Za-z0-9._/-])(?:${[...names.keys()]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegex)
    .join("|")})(?![A-Za-z0-9._/-])`,
  "g",
);
const replaceNames = (text: string) => text.replace(namesRegex, (name) => names.get(name) ?? name);

/** Swapping names inside an untranslated English sentence only makes it harder to read, so leave those alone. */
const maxLatinWordsAroundNames = 2;

function translateLine(line: string): string {
  if (!/[A-Za-z]/.test(line)) return line;

  const fragment = fragments.get(line);
  if (fragment !== undefined) return fragment;

  // Lines of a tree, e.g. in the output of scan-analyze.
  const tree = /^[\s\u2500-\u257f]*[\u2500-\u257f]\s*/.exec(line)?.[0];
  if (tree) return tree + translateLine(line.slice(tree.length));

  const key = line.replace(/\s+/g, " ").trim();
  const lead = /^\s*/.exec(line)?.[0] ?? "";
  const trail = /\s*$/.exec(line)?.[0] ?? "";

  const whole = exact.get(key);
  if (whole !== undefined) {
    // Keep the columns of tables made of spaces, e.g. "ls [dir]      Displays all files".
    const [, column, gap] = /^(\S.*?)(\s{3,})\S/.exec(line.trim()) ?? [];
    const columnKey = column?.replace(/\s+/g, " ") + " ";
    const aligned = gap && whole.startsWith(columnKey) ? column + gap + whole.slice(columnKey.length) : whole;
    return lead + aligned + trail;
  }

  for (const { regex, replacement } of patterns) {
    if (!regex.test(key)) continue;
    const result = key.replace(regex, replacement);
    if (result !== key) return lead + replaceNames(result) + trail;
  }

  const named = replaceNames(line);
  if (named === line) return line;
  return (named.match(/[A-Za-z]{2,}/g)?.length ?? 0) <= maxLatinWordsAroundNames ? named : line;
}

const cache = new Map<string, string>();
const maxCacheSize = 5000;

/** Returns the Chinese text, or the text itself if there is no translation. */
export function translate(text: string): string {
  const cached = cache.get(text);
  if (cached !== undefined) return cached;

  let result = translateLine(text);
  if (result === text && text.includes("\n")) result = text.split("\n").map(translateLine).join("\n");

  // Money, timers and logs produce an endless amount of different texts.
  if (cache.size >= maxCacheSize) cache.clear();
  cache.set(text, result);
  return result;
}
