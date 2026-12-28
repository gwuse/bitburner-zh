/** 把目标的安全等级压低一次。 @param {NS} ns */
export async function main(ns) {
  await ns.weaken(ns.args[0]);
}
