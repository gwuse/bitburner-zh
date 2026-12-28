/**
 * 在解说面板上写一条“亲手操作”的解说。不带参数就清空。
 * 用法：run say.js "正在做什么" "为什么" "接下来想做什么"
 * @param {NS} ns
 */
export async function main(ns) {
  const [doing, why, next] = ns.args.map(String);
  ns.write("commentary-manual.txt", doing ? JSON.stringify({ doing, why, next }) : "", "w");
}
