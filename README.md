# Bitburner 中文版

**[点这里直接在浏览器里玩](https://gwuse.github.io/bitburner-zh/)**，不用安装，存档保存在你自己的浏览器里。

[Bitburner](https://github.com/bitburner-official/bitburner-src) 是一款赛博朋克题材的编程放置游戏：你用真正的 JavaScript 写脚本，入侵服务器、赚钱、升级自己。这里是它的非官方简体中文版，基于稳定版 3.0.2。

英文说明见 [README.en.md](./README.en.md)。

## 汉化了什么

- 界面、终端输出、教程、帮助文档、剧情消息和城市地图，共一万多条词条。
- 命令、脚本 API、文件名和服务器名保留英文，方便对照英文攻略。
- 随时可以换回英文：选项 → 界面 → 中文界面。
- 没有改动游戏规则和数值。存档格式与原版相同，可以用“导出存档 / 导入存档”在两边来回搬。

网页版的存档和官方网页版是分开的。清除浏览器数据会删掉存档，请不时导出备份。

## 看 Claude 自己玩

`autoplay/` 里是 Claude 写的自动游玩脚本，会边玩边在右下角的解说面板上写出正在做什么、为什么、接下来想做什么。在游戏终端里依次运行：

```
wget https://gwuse.github.io/bitburner-zh/autoplay/start.js start.js
run start.js
```

你自己的脚本也能用解说面板，不占内存：

```js
ns.write("commentary-auto.txt", JSON.stringify({ goal: "目标", doing: "正在做", why: "为什么", next: "接下来" }), "w");
```

在选项 → 界面里可以关掉它。

## 本地运行

需要 Node.js 24 和 Git。

```
npm ci
npm run start:dev
```

然后打开 http://localhost:8000 。

## 改进翻译

- 修正或补充的词条写进 [`zh-CN.extra.json`](./src/Localization/locales/zh-CN.extra.json)，它会覆盖社区词典里的同名词条。
- `node tools/localization/find-missing.js` 会列出源码里还没有译文的界面文本。
- 玩的时候在浏览器控制台运行 `bitburnerZh.missing()`，可以看到刚才显示过但没翻到的文本。

## 相对原版改了哪些文件

- 新增：`src/Localization/`（汉化引擎和词典）、`src/Commentary/`（解说面板）、`autoplay/`、`tools/localization/`、`tools/deploy-pages.sh`、`test/jest/Localization/`
- 修改：`src/index.tsx`、`src/ui/GameRoot.tsx`、`src/GameOptions/ui/InterfacePage.tsx`、`src/Locations/ui/City.tsx`、`src/Themes/Styles.ts`，改动处都有“Bitburner 中文版”注释；原来的 `README.md` 改名为 `README.en.md`

## 致谢与许可

- 游戏本体：Daniel Y Xie 及 [Bitburner 贡献者](https://github.com/bitburner-official/bitburner-src/graphs/contributors)，[Apache 2.0 + Commons Clause](./license.txt)
- 大部分译文：[s567901/bitburner-zh-CN](https://github.com/s567901/bitburner-zh-CN)，CC BY-NC 4.0，详见[词典许可](./src/Localization/locales/LICENSE.md)

两份许可都**不允许拿去卖钱**。本项目与 Bitburner 官方无关。
