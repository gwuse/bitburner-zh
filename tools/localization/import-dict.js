/**
 * Converts the community dictionaries of https://github.com/s567901/bitburner-zh-CN (CC BY-NC 4.0) into plain JSON.
 * The dictionary files are only parsed, never executed: anything that is not a literal makes the import fail.
 *
 * Usage: node tools/localization/import-dict.js <path to zh-locale folder>
 */
const fs = require("fs");
const path = require("path");
const parser = require("@babel/parser");
const traverse = require("@babel/traverse").default;

const sourceDir = process.argv[2];
if (!sourceDir) throw new Error("Usage: import-dict.js <path to zh-locale folder>");

// Same order as the original index.html. Later files win.
const order = [
  "docs1",
  "docs2",
  "docs3",
  "docs4",
  "docs5",
  "tutorial",
  "core",
  "names",
  "terminal",
  "runtime",
  "runtime2",
];
order.push("options", "pages1", "pages2", "pages3", "pages4", "pages5", "v302");

const literal = (node) => {
  if (node.type === "StringLiteral") return node.value;
  if (node.type === "TemplateLiteral" && node.expressions.length === 0) return node.quasis[0].value.cooked;
  if (node.type === "BinaryExpression" && node.operator === "+") return literal(node.left) + literal(node.right);
  throw new Error(`Unexpected ${node.type} at line ${node.loc.start.line}`);
};
const entries = (node) =>
  node.properties.map((p) => {
    if (p.type !== "ObjectProperty" || p.computed) throw new Error(`Unexpected ${p.type} at ${p.loc.start.line}`);
    return [p.key.type === "Identifier" ? p.key.name : literal(p.key), literal(p.value)];
  });
const normalize = (s) => s.replace(/\s+/g, " ").trim();

const out = { exact: {}, fragments: {}, names: {}, patterns: [] };
for (const name of order) {
  const file = path.join(sourceDir, `dict-${name}.js`);
  const ast = parser.parse(fs.readFileSync(file, "utf8"), { sourceType: "script" });
  traverse(ast, {
    CallExpression({ node }) {
      const callee = node.callee;
      if (callee.type !== "MemberExpression" || callee.object.name !== "BitburnerZH") return;
      const method = callee.property.name;
      const arg = node.arguments[0];
      if (method === "exact") {
        for (const [k, v] of entries(arg)) if (normalize(k)) out.exact[normalize(k)] = v;
      } else if (method === "frag") {
        for (const [k, v] of entries(arg)) if (k) out.fragments[k] = v;
      } else if (method === "names") {
        for (const [k, v] of entries(arg)) if (k) out.names[k] = v;
      } else if (method === "patterns") {
        for (const el of arg.elements) {
          const [re, tpl] = el.elements;
          if (re.type !== "RegExpLiteral") throw new Error(`Unexpected ${re.type} in ${file}`);
          out.patterns.push([re.pattern, re.flags, literal(tpl)]);
        }
      } else throw new Error(`Unknown method ${method} in ${file}`);
    },
  });
}

const target = path.join(__dirname, "../../src/Localization/locales/zh-CN.community.json");
fs.writeFileSync(target, JSON.stringify(out, null, 1) + "\n");
console.log(
  Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Array.isArray(v) ? v.length : Object.keys(v).length])),
);
