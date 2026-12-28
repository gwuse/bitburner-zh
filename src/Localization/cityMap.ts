/** Bitburner 中文版新增文件：城市字符画地图上的中文地名。 */
import { LocationName } from "@enums";
import { isChineseEnabled } from "./Localization";
import { translate } from "./translate";

/** Labels that differ from the name of the location, or whose translation is too wide for the map. */
const specialLabels: Record<string, string> = {
  "aevum police headquarters": "永恒警察总部",
  "alpha ent.": "阿尔法企业",
  "carmichael sec.": "卡迈克尔安保",
  casino: "赌场",
  church: "机器神教会",
  cia: "中情局",
  "city hall": "市政厅",
  "clarke inc.": "克拉克公司",
  "fulcrum tech.": "支点科技",
  glitch: "异常点",
  "netlink tech.": "网链科技",
  nsa: "国安",
  nwo: "NWO",
  "omega soft.": "欧米伽软件",
  "omnitek inc.": "全技公司",
  "solaris space system": "索拉里斯太空系统",
  "storm tech.": "风暴科技",
  "syscore sec.": "系统核心证券",
  zb: "ZB",
};
const locationLabels = new Map(Object.values(LocationName).map((name) => [name.toLowerCase(), name]));

/** Returns undefined if the label should be shown in English. */
export function getChineseCityLabel(label: string): string | undefined {
  if (!isChineseEnabled()) return undefined;
  const name = locationLabels.get(label);
  return specialLabels[label] ?? (name && translate(name));
}
