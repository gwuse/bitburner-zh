/**
 * 买云服务器并不断升级。由 auto.js 放到有空位的机器上运行，通过端口 1 告诉总控买了什么。
 * 参数：至少留多少钱不动
 * @param {NS} ns
 */
export async function main(ns) {
  const floorReserve = Number(ns.args[0] ?? 0);
  // 下一个要买的破解程序：攒够它之前不动这笔钱，否则永远攒不出来
  const goals = [["relaySMTP.exe", 5e6], ["HTTPWorm.exe", 3e7]];
  const minRam = 16;
  while (true) {
    const goal = goals.find(([file]) => !ns.fileExists(file, "home"));
    const money = ns.getServerMoneyAvailable("home") - Math.max(floorReserve, goal ? goal[1] : 0);
    const names = ns.cloud.getServerNames();
    if (names.length < ns.cloud.getServerLimit()) {
      let ram = minRam;
      while (ram * 2 <= ns.cloud.getRamLimit() && ns.cloud.getServerCost(ram * 2) <= money) ram *= 2;
      if (ns.cloud.getServerCost(ram) <= money) {
        const name = ns.cloud.purchaseServer(`claude-${names.length}`, ram);
        if (name) ns.port.write(1, `买下云服务器 ${name}，${ns.format.ram(ram)}`);
      }
    } else {
      const smallest = names.sort((a, b) => ns.getServerMaxRam(a) - ns.getServerMaxRam(b))[0];
      const ram = ns.getServerMaxRam(smallest) * 2;
      if (ram <= ns.cloud.getRamLimit() && ns.cloud.getServerUpgradeCost(smallest, ram) <= money) {
        if (ns.cloud.upgradeServer(smallest, ram)) ns.port.write(1, `把 ${smallest} 升级到 ${ns.format.ram(ram)}`);
      }
    }
    await ns.sleep(5000);
  }
}
