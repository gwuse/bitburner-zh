/**
 * 总控：拿下所有能拿下的服务器，把它们的内存凑在一起偷钱；同时把想法写到解说面板。
 *
 * 开局 home 只有 8 GB，所以这里不用昂贵的分析函数，公式直接自己算（来自游戏源码 src/Hacking.ts）。
 * 注意：游戏按标识符的名字计算内存，变量不能叫 hack、grow、share 之类。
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

  /**
   * 每个目标有两种打法，按每秒收入选：
   *   抢：不管安全和余额，直接偷它现有的存款。开局线程少，养不起服务器，只能这样。
   *   养：把它维持在低安全、高余额，每轮只偷走能补回来的那部分。线程多了以后收入稳定得多。
   */
  const evaluate = (host, level, capacity) => {
    const need = ns.getServerRequiredHackingLevel(host);
    const floor = ns.getServerMinSecurityLevel(host);
    const max = ns.getServerMaxMoney(host);
    const security = ns.getServerSecurityLevel(host);
    const money = Math.max(1, ns.getServerMoneyAvailable(host));
    const seconds = (difficulty) => (5 * (2.5 * need * difficulty + 500)) / (level + 50);
    const chance = (difficulty) => Math.max(0, 1 - need / (1.75 * level)) * (1 - difficulty / 100);
    // 每个线程能偷走的比例
    const portion = ((1 - security / 100) * (level - need + 1)) / level / 240;
    const growthPerThread = Math.log(Math.min(1.0035, 1 + 0.03 / floor)) * (ns.getServerGrowth(host) / 100);
    // 把余额养到六成所需的线程，以及每轮偷多少才补得回来
    const threadsToFill = Math.max(0, Math.log((max * 0.6) / money) / growthPerThread);
    const steal = Math.min(0.4, 1 - Math.exp(-0.6 * capacity * growthPerThread));

    const raidRate = (money * Math.min(0.5, portion * capacity) * chance(security)) / seconds(security);
    const farmRate = threadsToFill > 5 * capacity ? 0 : (max * 0.6 * steal * chance(floor)) / (4 * seconds(floor));
    const raid = raidRate > farmRate;
    const rate = Math.max(raidRate, farmRate);
    return { host, floor, max, security, money, portion, growthPerThread, threadsToFill, steal, raid, rate };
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

    // 重新载入页面后，上次的任务会从头再跑一遍；先认领它们，免得重复派活。
    if (tick === 0) {
      for (const host of rooted) {
        for (const { filename, threads, args } of ns.ps(host)) {
          const kind = Object.keys(workers).find((key) => workers[key][0] === filename);
          if (!kind) continue;
          const target = String(args[0]);
          jobs.push({ target, kind, threads, end: now + ns.getHackTime(target) * workers[kind][2] + 200 });
        }
      }
    }

    const capacity = rooted.reduce((sum, host) => sum + Math.floor(ns.getServerMaxRam(host) / 1.75), 0);
    const targets = rooted
      .filter((host) => ns.getServerMaxMoney(host) > 0 && ns.getServerRequiredHackingLevel(host) <= level)
      .map((host) => evaluate(host, level, capacity))
      .sort((a, b) => b.rate - a.rate);

    // 钱够了就派云服务器采购员，它自己要占 6 GB 左右。
    if (!cloudHost && ns.getServerMoneyAvailable("home") > 5e6) {
      const host = rooted.find((h) => h !== "home" && ns.getServerMaxRam(h) - ns.getServerUsedRam(h) >= 7);
      if (host && ns.exec("cloud.js", host, 1, 2e6)) cloudHost = host;
    }
    const message = ns.port.read(1);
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
      const wanted = Math.max(0, Math.floor(threads));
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
    for (const target of targets) {
      const { host, floor, max, security, money, portion, growthPerThread, steal, raid } = target;
      const isMain = target === targets[0];
      if (raid) {
        const sent = launch("H", host, Math.ceil(0.5 / portion) - flying(host, "H"));
        launch("W", host, Math.ceil((sent * 0.002) / 0.05));
        if (isMain) phase = "raid";
        continue;
      }

      const extra = security - floor + 0.002 * flying(host, "H") + 0.004 * flying(host, "G");
      launch("W", host, Math.ceil(extra / 0.05) - flying(host, "W"));
      if (security > floor + 5) continue;

      // 只差一小口（不到它余额的三成）就能买下一个破解程序时，不等养肥，先偷够。
      const price = [0, 0, 5e6, 3e7, 2.5e8][crackers.filter(([file]) => ns.fileExists(file, "home")).length] ?? 0;
      const gap = price - ns.getServerMoneyAvailable("home");
      if (isMain && gap > 0 && gap < money * 0.3) {
        const odds = Math.max(0.1, 1 - ns.getServerRequiredHackingLevel(host) / (1.75 * level));
        launch("H", host, Math.ceil((1.3 * gap) / (money * portion * odds)) - flying(host, "H"));
      }

      const stolenSoon = Math.min(0.9, portion * flying(host, "H"));
      const toGrow = Math.log(max / (money * (1 - stolenSoon))) / growthPerThread;
      const sent = launch("G", host, Math.ceil(toGrow) - flying(host, "G"));
      launch("W", host, Math.ceil((sent * 0.004) / 0.05));
      if (isMain) phase = "money";
      if (money < max * 0.6) continue;

      launch("H", host, Math.max(1, Math.floor(steal / portion)) - flying(host, "H"));
      if (isMain) phase = "steal";
    }

    // 解说
    const best = targets[0];
    if (best) {
      const cash = ns.getServerMoneyAvailable("home");
      const owned = crackers.filter(([file]) => ns.fileExists(file, "home")).length;
      const goal = [
        "攒 70 万，买 TOR 路由器和 BruteSSH，去敲要开 1 个端口的服务器",
        "攒 150 万买 FTPCrack，去敲要开 2 个端口的服务器",
        "攒 500 万买 relaySMTP，同时扩充 home 内存",
        "攒 3000 万买 HTTPWorm，打更肥的目标",
        "攒 2.5 亿买 SQLInject，所有服务器都能进",
        "继续升级云服务器，准备安装第一批义体",
      ][owned];
      const dollars = (n) => `$${ns.format.number(n)}`;
      const [doing, why, next] = {
        raid: [
          `主攻 ${best.host}：直接抢它的存款`,
          `它有 ${dollars(best.money)}。想养肥它大约要 ${Math.ceil(
            best.threadsToFill,
          )} 个线程，我一共才 ${capacity} 个，先抢现成的更快`,
          "抢到不划算了就换下一家，赚的钱拿去扩充线程",
        ],
        security: [
          `主攻 ${best.host}：先压低安全等级`,
          `安全等级现在是 ${best.security.toFixed(1)}，最低能到 ${best.floor}。安全越低，偷钱越快、越容易成功`,
          "安全压下来以后，给它补钱",
        ],
        money: [
          `主攻 ${best.host}：把它的钱养肥`,
          `它有 ${dollars(best.money)}，上限 ${dollars(best.max)}。每次偷的是百分比，养肥再偷才划算`,
          "养到六成以上就开始偷",
        ],
        steal: [
          `主攻 ${best.host}：边偷边补`,
          `每轮偷走约 ${Math.max(1, Math.round(best.steal * 100))}%，同时补钱、压安全，让它一直保持在高位`,
          "有空闲线程就顺手打第二、第三个目标",
        ],
      }[phase];
      const busy = jobs.reduce((sum, job) => sum + job.threads, 0);
      const status = `控制 ${rooted.length}/${all.length} 台服务器，${busy} 个线程在跑，现金 ${dollars(cash)}`;
      const entry = { goal, doing, why: `${why}。${status}`, next: news ? `${next}（${news}）` : next };
      ns.write("commentary-auto.txt", JSON.stringify(entry), "w");
    }
    await ns.sleep(1000);
  }
}
