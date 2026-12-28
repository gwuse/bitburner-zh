/** Lists the texts in the JSX of the game that have no Chinese translation yet. Usage: node tools/localization/find-missing.js */
const fs = require("fs");
const path = require("path");
const Module = require("module");
const babel = require("@babel/core");
const parser = require("@babel/parser");
const traverse = require("@babel/traverse").default;

const root = path.join(__dirname, "../../src");
const translateFile = path.join(root, "Localization/translate.ts");
const translateModule = new Module(translateFile);
translateModule.filename = translateFile;
translateModule.paths = Module._nodeModulePaths(root);
translateModule._compile(babel.transformFileSync(translateFile).code, translateFile);
const { translate } = translateModule.exports;

const ignored =
  /[\\/](DevMenu|Localization|Commentary|ThirdParty|Literature|Documentation)[\\/]|DevMenu\.tsx$|Apr1\.tsx$/;
const files = fs
  .readdirSync(root, { recursive: true })
  .map((file) => path.join(root, file))
  .filter((file) => file.endsWith(".tsx") && !ignored.test(file));
const textProps = new Set([
  "title",
  "placeholder",
  "label",
  "text",
  "tooltip",
  "aria-label",
  "primary",
  "confirmationText",
]);

/** Same whitespace rules as the JSX compiler. */
const cleanJsxText = (text) =>
  text
    .split(/\r?\n/)
    .map((line, i, all) => {
      let result = line.replace(/\t/g, " ");
      if (i !== 0) result = result.trimStart();
      if (i !== all.length - 1) result = result.trimEnd();
      return result;
    })
    .filter(Boolean)
    .join(" ");

const missing = new Map();
for (const file of files) {
  const ast = parser.parse(fs.readFileSync(file, "utf8"), { sourceType: "module", plugins: ["typescript", "jsx"] });
  const check = (text) => {
    if (!/[A-Za-z]{2,}/.test(text) || translate(text) !== text) return;
    if (!missing.has(text)) missing.set(text, path.relative(root, file).replace(/\\/g, "/"));
  };
  traverse(ast, {
    JSXText: ({ node }) => check(cleanJsxText(node.extra?.raw ? node.value : node.value)),
    JSXAttribute: ({ node }) => {
      if (textProps.has(node.name.name) && node.value?.type === "StringLiteral") check(node.value.value);
    },
    JSXExpressionContainer: ({ node, parent }) => {
      if (parent.type === "JSXAttribute" && !textProps.has(parent.name.name)) return;
      const visit = (e) => {
        if (e.type === "StringLiteral") check(e.value);
        else if (e.type === "ConditionalExpression") [e.consequent, e.alternate].forEach(visit);
        else if (e.type === "LogicalExpression") visit(e.right);
      };
      visit(node.expression);
    },
  });
}
for (const [text, file] of missing) console.log(`${file}\t${JSON.stringify(text)}`);
console.error(`${missing.size} texts without translation in ${files.length} files`);
