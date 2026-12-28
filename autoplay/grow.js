/** 给目标补一次钱。 @param {NS} ns */
export async function main(ns) {
  await ns.grow(ns.args[0]);
}
