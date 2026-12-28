import { translate } from "../../../src/Localization/translate";

describe("translate", () => {
  test("whole texts keep their surrounding whitespace", () => {
    expect(translate("Terminal")).toBe("终端");
    expect(translate("  Terminal ")).toBe("  终端 ");
  });
  test("patterns translate the names they capture", () => {
    expect(translate("Joined CyberSec faction")).toBe("已加入「网络保安」派系");
  });
  test("multi-line texts are translated line by line", () => {
    expect(translate("Terminal\nxyzzy\nOptions")).toBe(`${translate("Terminal")}\nxyzzy\n${translate("Options")}`);
  });
  test("tree lines keep their branches", () => {
    expect(translate("  ┃     Number of open ports required to NUKE: 5\n")).toBe(
      "  ┃     运行 NUKE 所需开放端口数：5\n",
    );
    expect(translate("  ┗ iron-gym\n")).toBe("  ┗ iron-gym\n");
  });
  test("columns made of spaces stay aligned", () => {
    expect(translate("    cat [file]                       Display the contents of a file")).toBe(
      "    cat [file]                       显示文件内容",
    );
  });
  test("hostnames, filenames and unknown sentences stay as they are", () => {
    for (const text of ["n00dles", "foodnstuff", "home", "hack.js", "CSEC", "BruteSSH.exe", "$1.234m"]) {
      expect(translate(text)).toBe(text);
    }
    const sentence = "Some brand new sentence about Daedalus that nobody translated";
    expect(translate(sentence)).toBe(sentence);
  });
});
