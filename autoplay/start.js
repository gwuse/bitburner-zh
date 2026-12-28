/**
 * 下载全部脚本并启动总控。在游戏终端里依次运行：
 *   wget https://gwuse.github.io/bitburner-zh/autoplay/start.js start.js
 *   run start.js
 * @param {NS} ns
 */
export async function main(ns) {
  const base = String(ns.args[0] ?? "https://gwuse.github.io/bitburner-zh/autoplay/");
  for (const file of ["hack.js", "grow.js", "weaken.js", "cloud.js", "say.js", "find.js", "auto.js"]) {
    if (!(await ns.wget(`${base}${file}?t=${Date.now()}`, file))) {
      ns.tprint(`ERROR 下载 ${file} 失败`);
      return;
    }
  }
  ns.tprint("脚本下载完成，马上启动总控 auto.js");
  ns.spawn("auto.js", { threads: 1, spawnDelay: 500 });
}
