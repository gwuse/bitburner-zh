/** 偷一次钱。 @param {NS} ns */
export async function main(ns) {
  await ns.hack(ns.args[0]);
}
