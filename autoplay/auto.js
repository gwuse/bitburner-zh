/**
 * 总控：拿下所有能拿下的服务器，把它们的内存凑在一起，削弱、补钱、偷钱；同时把想法写到解说面板。
 *
 * 开局 home 只有 8 GB，所以这里不用昂贵的分析函数，公式直接自己算（来自游戏源码 src/Hacking.ts）。
 * 注意：游戏按标识符的名字计算内存，变量不能叫 hack、grow、run 之类。
 * @param {NS} ns
 */
export async function main(ns) {
  ns.disableLog("ALL");
  /** 种类: [脚本, 每线程内存, 耗时是偷钱的几倍] */
  const workers = { H: ["hack.js", 1.7, 1], G: ["grow.js", 1.75, 3.2], W: ["weaken.js", 1.75, 4] };
  const reserveOnHome = 1.6; // 留给 say.js
  /** 正在路上的任务：{ target, kind, threads, end } */
  let jobs = [];
  let cloudHost = "";
  let news = "";
  const known = new Set(["home"]);

  const crackers = [
    ["BruteSSH.exe", (host) => ns.brutessh(host)],
    ["FTPCrack.exe", (host) => ns.ftpcrack(host)],
    ["relaySMTP.exe", (host) => ns.relaysmtp(host)],
    ["HTTPWorm.exe", (host) => ns.httpworm(host)],
    ["SQLInject.exe", (host) => ns.sqlinject(host)],
  ];

  const findServers = () => {
    const found = ["home"];
    for (const host of found) for (const next of ns.scan(host)) if (!found.includes(next)) found.push(next);
    return found;
  };

  const tryRoot = (host) => {
    if (ns.hasRootAccess(host)) return true;
    const ready = crackers.filter(([file]) => ns.fileExists(file, "home"));
    if (ready.length < ns.getServerNumPortsRequired(host)) return false;
    for (const [, open] of ready) open(host);
    return ns.nuke(host);
  };

  for (let tick = 0; ; tick++) {
    const now = Date.now();
    jobs = jobs.filter((job) => job.end > now);
    const level = ns.getHackingLevel();
    const all = findServers();
    const rooted = all.filter(tryRoot);
    for (const host of rooted) {
      if (known.has(host)) continue;
      known.add(host);
      ns.scp(["hack.js", "grow.js", "weaken.js", "cloud.js"], host, "home");
      if (tick > 0) news = `刚拿下 ${host}`;
    }

    // 越有钱、越快打完的目标越好。等级要求超过自己一半的目标太慢，先不碰。
    const targets = rooted
      .filter((host) => ns.getServerMaxMoney(host) > 0)
      .map((host) => {
        const need = ns.getServerRequiredHackingLevel(host);
        const floor = ns.getServerMinSecurityLevel(host);
        const max = ns.getServerMaxMoney(host);
        const seconds = (5 * (2.5 * need * floor + 500)) / (level + 50);
        const chance = Math.max(0, ((1.75 * level - need) / (1.75 * level)) * ((100 - floor) / 100));
        return { host, need, floor, max, score: (max * chance) / seconds };
      })
      .filter(({ need }) => need <= Math.max(1, level / 2))
      .sort((a, b) => b.score - a.score);

    // 钱够了就派云服务器采购员，它自己要占 6 GB 左右。
    if (!cloudHost && ns.getServerMoneyAvailable("home") > 5e6) {
      const host = rooted.find((h) => h !== "home" && ns.getServerMaxRam(h) - ns.getServerUsedRam(h) >= 6.5);
      if (host && ns.exec("cloud.js", host, 1, 2e6)) cloudHost = host;
    }
    const message = ns.readPort(1);
    if (message !== "NULL PORT DATA") news = String(message);

    const hosts = rooted
      .map((host) => ({
        host,
        free: ns.getServerMaxRam(host) - ns.getServerUsedRam(host) - (host === "home" ? reserveOnHome : 0),
      }))
      .sort((a, b) => b.free - a.free);

    /** 把 threads 个线程摊到各台机器上，返回实际派出的数量。 */
    const launch = (kind, target, threads) => {
      const [file, ram, factor] = workers[kind];
      const wanted = Math.floor(threads);
      let left = wanted;
      for (const slot of hosts) {
        if (left < 1) break;
        const count = Math.min(left, Math.floor(slot.free / ram));
        if (count < 1 || !ns.exec(file, slot.host, count, target, now, left)) continue;
        slot.free -= count * ram;
        left -= count;
      }
      if (left < wanted) {
        jobs.push({ target, kind, threads: wanted - left, end: now + ns.getHackTime(target) * factor + 200 });
      }
      return wanted - left;
    };
    const flying = (target, kind) =>
      jobs.reduce((sum, job) => sum + (job.target === target && job.kind === kind ? job.threads : 0), 0);

    let phase = "security";
    for (const { host, need, floor, max } of targets) {
      const isMain = host === targets[0].host;
      const security = ns.getServerSecurityLevel(host);
      const money = Math.max(1, ns.getServerMoneyAvailable(host));

      const extra = security - floor + 0.002 * flying(host, "H") + 0.004 * flying(host, "G");
      const weakenThreads = Math.ceil(extra / 0.05) - flying(host, "W");
      if (weakenThreads > 0) launch("W", host, weakenThreads);
      if (security > floor + 5) continue;

      // 每个线程能偷走的比例，以及已经派出去的线程将要偷走的比例
      const portion = Math.max(1e-6, (((100 - security) / 100) * (level - need + 1)) / level / 240);
      const stolenSoon = Math.min(0.9, portion * flying(host, "H"));
      const growthPerThread = Math.log(Math.min(1.0035, 1 + 0.03 / security)) * (ns.getServerGrowth(host) / 100);
      const growThreads = Math.ceil(Math.log(max / (money * (1 - stolenSoon))) / growthPerThread) - flying(host, "G");
      if (growThreads > 0) {
        const sent = launch("G", host, growThreads);
        if (sent > 0) launch("W", host, Math.ceil((sent * 0.004) / 0.05));
      }
      if (isMain) phase = "money";
      if (money < max * 0.6) continue;

      const hackThreads = Math.max(1, Math.floor(0.4 / portion)) - flying(host, "H");
      if (hackThreads > 0) launch("H", host, hackThreads);
      if (isMain) phase = "steal";
    }

    // 解说
    const best = targets[0];
    if (best) {
      const cash = ns.getServerMoneyAvailable("home");
      const owned = crackers.filter(([file]) => ns.fileExists(file, "home")).length;
      const goal = [
        "攒 70 万，买 TOR 路由器和 BruteSSH，去敲要开 1 个端口的服务器",
        "攒 150 万买 FTPCrack，再给 CSEC 植入后门，加入网络保安",
        "攒 500 万买 relaySMTP，同时扩充 home 内存",
        "攒 3000 万买 HTTPWorm，打更肥的目标",
        "攒 2.5 亿买 SQLInject，所有服务器都能进",
        "继续升级云服务器，准备安装第一批义体",
      ][owned];
      const [doing, why, next] = {
        security: [
          `主攻 ${best.host}：先压低安全等级`,
          `安全等级现在是 ${ns.getServerSecurityLevel(best.host).toFixed(1)}，最低能到 ${
            best.floor
          }。安全越低，偷钱越快、越容易成功`,
          "安全压下来以后，给它补钱",
        ],
        money: [
          `主攻 ${best.host}：把它的钱养肥`,
          `它有 $${ns.format.number(ns.getServerMoneyAvailable(best.host))}，上限 $${ns.format.number(
            best.max,
          )}。每次偷的是百分比，养肥再偷才划算`,
          "养到六成以上就开始偷",
        ],
        steal: [
          `主攻 ${best.host}：边偷边补`,
          "每轮最多偷四成，同时补钱、压安全，让它一直保持在高位",
          "有空闲线程就顺手打第二、第三个目标",
        ],
      }[phase];
      const threads = jobs.reduce((sum, job) => sum + job.threads, 0);
      const status = `控制 ${rooted.length}/${all.length} 台服务器，${threads} 个线程在跑，现金 $${ns.format.number(
        cash,
      )}`;
      const entry = { goal, doing, why: `${why}。${status}`, next: news ? `${next}（${news}）` : next };
      ns.write("commentary-auto.txt", JSON.stringify(entry), "w");
    }
    await ns.sleep(1000);
  }
}
