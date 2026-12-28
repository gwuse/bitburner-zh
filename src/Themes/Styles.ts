import { IStyleSettings } from "@nsdefs";

export const defaultStyles: IStyleSettings = {
  lineHeight: 1.5,
  fontSize: 14,
  tailFontSize: 16,
  // Bitburner 中文版：补上中文黑体，否则浏览器会用宋体显示中文
  fontFamily: `JetBrainsMono, "Courier New", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", monospace`,
};
