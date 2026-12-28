/**
 * 打印通往指定服务器的连接命令；不带参数就查几台派系服务器。
 * 用法：run find.js avmnite-02h
 * @param {NS} ns
 */
export async function main(ns) {
  const wanted = ns.args.length ? ns.args.map(String) : ["CSEC", "avmnite-02h", "I.I.I.I", "run4theh111z"];
  const routes = new Map([["home", ["home"]]]);
  for (const [host, route] of routes) {
    for (const next of ns.scan(host)) if (!routes.has(next)) routes.set(next, [...route, next]);
  }
  for (const host of wanted) {
    const route = routes.get(host);
    if (!route) {
      ns.tprint(`${host}：没找到`);
      continue;
    }
    const level = ns.getServerRequiredHackingLevel(host);
    const ports = ns.getServerNumPortsRequired(host);
    ns.tprint(`${host}：要 ${level} 级、${ports} 个端口，root ${ns.hasRootAccess(host) ? "有" : "无"}`);
    ns.tprint(route.map((step) => (step === "home" ? "home" : `connect ${step}`)).join("; "));
  }
}
