import { formatDistance, Locale } from 'date-fns';

import { ConnectionItem } from '~/api/connections';
import { FormattedConn } from '~/store/connections';

export type SourceMapItem = {
  reg: string;
  name: string;
};

/** 单元格的渲染形态，决定 ConnectionTable 走哪个分支 */
export type ConnectionColumnKind = 'ctrl' | 'host' | 'chip' | 'chain' | 'text';

export type ConnectionColumn = {
  id: string;
  /** i18n key */
  labelKey: string;
  /** 最小宽度（px）；grow 为空时即固定宽度 */
  width: number;
  /** >0 时参与剩余空间按比例分配 */
  grow?: number;
  /** grow 分配的上限（px）。到顶后余量让给别的列，都到顶就留白，避免宽屏下把几列撑得过分 */
  max?: number;
  align?: 'left' | 'right';
  kind: ConnectionColumnKind;
  sortable?: boolean;
  /** 数值列按数字比较，其余按 localeCompare */
  numeric?: boolean;
  /** Custom row comparator; takes precedence over `numeric` and `localeCompare`. */
  compare?: (a: FormattedConn, b: FormattedConn) => number;
  /** 首次点该列时的方向，缺省为 asc */
  defaultSortDir?: SortDir;
  /** 排序时读的 FormattedConn 字段，缺省为列 id */
  sortKey?: keyof FormattedConn;
  /**
   * 有它的列可以在列头按取值筛选。返回这条连接在该列上的取值，命中任一个即算命中；
   * 节点链每一跳都是一个取值，其余列只有一个。
   */
  filterValues?: (conn: FormattedConn) => string[];
  /** Custom comparator for sorting filter options; defaults to `localeCompare`. */
  compareFilterValue?: (a: string, b: string) => number;
  /** 筛选面板里把取值分段显示，目前只有节点链区分代理组和末端节点 */
  filterSection?: (value: string, conn: FormattedConn) => FilterSection;
};

export type FilterSection = 'group' | 'node';

export const SOURCE_MAP_STORAGE_KEY = 'sourceMap';
export const COLUMNS_STORAGE_KEY = 'connColumns';
export const SETTINGS_STORAGE_KEY = 'connSettings';
export const SORT_STORAGE_KEY = 'connSort';

/** 全部可用列，同时也是「可用列」面板里的展示顺序 */
export const CONNECTION_COLUMNS: ConnectionColumn[] = [
  { id: 'ctrl', labelKey: 'c_ctrl', width: 34, kind: 'ctrl', sortable: false },
  { id: 'start', labelKey: 'c_time', width: 84, kind: 'text', numeric: true },
  {
    id: 'type',
    labelKey: 'c_type',
    width: 120,
    kind: 'chip',
    filterValues: (conn) => [conn.type],
  },
  {
    id: 'source',
    labelKey: 'c_source',
    width: 120,
    kind: 'text',
    compare: (a, b) =>
      compareIP(a.sourceIP, b.sourceIP) ||
      (Number(a.sourcePort) || 0) - (Number(b.sourcePort) || 0),
    // 单元格显示 ip:port，按端口筛没有意义，按 IP 筛
    filterValues: (conn) => [conn.sourceIP],
    compareFilterValue: compareIP,
  },
  // 100px 连 `abcde…com:443` 都放不下，域名列单独放宽一点，其余列让步
  { id: 'host', labelKey: 'c_host', width: 120, grow: 1.6, max: 380, kind: 'host' },
  {
    id: 'rule',
    labelKey: 'c_rule',
    width: 70,
    grow: 1,
    max: 220,
    kind: 'chip',
    filterValues: (conn) => [conn.rule],
  },
  {
    id: 'chains',
    labelKey: 'c_chains',
    width: 140,
    grow: 1.15,
    max: 280,
    kind: 'chain',
    sortKey: 'chainsFull',
    filterValues: (conn) => conn.chains,
    filterSection: (value, conn) => (value === conn.chainNode ? 'node' : 'group'),
  },
  {
    id: 'downloadSpeedCurr',
    labelKey: 'c_dl_speed',
    width: 80,
    align: 'right',
    kind: 'text',
    numeric: true,
    defaultSortDir: 'desc',
  },
  {
    id: 'uploadSpeedCurr',
    labelKey: 'c_ul_speed',
    width: 80,
    align: 'right',
    kind: 'text',
    numeric: true,
    defaultSortDir: 'desc',
  },
  {
    id: 'download',
    labelKey: 'c_dl',
    width: 74,
    align: 'right',
    kind: 'text',
    numeric: true,
    defaultSortDir: 'desc',
  },
  {
    id: 'upload',
    labelKey: 'c_ul',
    width: 74,
    align: 'right',
    kind: 'text',
    numeric: true,
    defaultSortDir: 'desc',
  },
  {
    id: 'process',
    labelKey: 'c_process',
    width: 110,
    kind: 'text',
    filterValues: (conn) => [conn.process ?? '-'],
  },
  {
    id: 'chainNode',
    labelKey: 'c_node',
    width: 110,
    kind: 'text',
    filterValues: (conn) => [conn.chainNode],
  },
  {
    id: 'sourcePort',
    labelKey: 'c_source_port',
    width: 72,
    align: 'right',
    kind: 'text',
    numeric: true,
  },
  {
    id: 'destinationIP',
    labelKey: 'c_destination_ip',
    width: 130,
    kind: 'text',
    compare: (a, b) => compareIP(a.destinationIP, b.destinationIP),
  },
  {
    id: 'network',
    labelKey: 'c_network',
    width: 70,
    kind: 'text',
    // 单元格显示的是大写
    filterValues: (conn) => [conn.network.toUpperCase()],
  },
  { id: 'sniffHost', labelKey: 'c_sni', width: 130, kind: 'text' },
  {
    id: 'outboundType',
    labelKey: 'c_outbound_type',
    width: 84,
    kind: 'text',
    filterValues: (conn) => [conn.outboundType],
  },
];

export const CONNECTION_COLUMN_MAP: Record<string, ConnectionColumn> = Object.fromEntries(
  CONNECTION_COLUMNS.map((column) => [column.id, column]),
);

export const CONNECTION_COLUMNS_DEFAULT: string[] = [
  'ctrl',
  'start',
  'type',
  'source',
  'host',
  'rule',
  'chains',
  'downloadSpeedCurr',
  'uploadSpeedCurr',
  'download',
  'upload',
];

export type SortDir = 'asc' | 'desc';
export type SortState = { key: string; dir: SortDir };
/** 默认按连接时长升序，也就是最新建立的连接排在最上面 */
export const SORT_DEFAULT: SortState = { key: 'start', dir: 'asc' };

export function getDefaultSortDir(key: string): SortDir {
  return CONNECTION_COLUMN_MAP[key]?.defaultSortDir ?? 'asc';
}

export type ConnectionSettings = {
  /** 匹配规则 / 代理链的正则，命中的连接不显示 */
  hideRegex: string;
  hideEnabled: boolean;
  /** 代理链显示每一跳而非只显示末端节点 */
  fullChain: boolean;
};

export const CONNECTION_SETTINGS_DEFAULT: ConnectionSettings = {
  hideRegex: 'DIRECT|dns-out',
  hideEnabled: false,
  fullChain: false,
};

function readJSON<T>(key: string): T | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function getInitialSourceMap(): SourceMapItem[] {
  return readJSON<SourceMapItem[]>(SOURCE_MAP_STORAGE_KEY) ?? [];
}

export function saveSourceMap(sourceMap: SourceMapItem[]) {
  localStorage.setItem(SOURCE_MAP_STORAGE_KEY, JSON.stringify(sourceMap));
}

export function getInitialColumns(): string[] {
  const saved = readJSON<string[]>(COLUMNS_STORAGE_KEY);
  if (!Array.isArray(saved)) return [...CONNECTION_COLUMNS_DEFAULT];
  // 存量数据里可能有已经不存在的列 id，过滤掉；全空则退回默认
  const valid = saved.filter((id) => CONNECTION_COLUMN_MAP[id]);
  return valid.length > 0 ? valid : [...CONNECTION_COLUMNS_DEFAULT];
}

export function saveColumns(columns: string[]) {
  localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(columns));
}

export function getInitialSettings(): ConnectionSettings {
  return {
    ...CONNECTION_SETTINGS_DEFAULT,
    ...(readJSON<ConnectionSettings>(SETTINGS_STORAGE_KEY) ?? {}),
  };
}

export function saveSettings(settings: ConnectionSettings) {
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

export function getInitialSort(): SortState {
  const saved = readJSON<SortState>(SORT_STORAGE_KEY);
  if (!saved || !CONNECTION_COLUMN_MAP[saved.key]) return { ...SORT_DEFAULT };
  return { key: saved.key, dir: saved.dir === 'desc' ? 'desc' : 'asc' };
}

export function saveSort(sort: SortState) {
  localStorage.setItem(SORT_STORAGE_KEY, JSON.stringify(sort));
}

export function arrayToIdKv<T extends { id: string }>(items: T[]) {
  const result: Record<string, T> = {};
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    result[item.id] = item;
  }
  return result;
}

function hasSubstring(value: string | undefined, pattern: string) {
  return (value ?? '').toLowerCase().includes(pattern.toLowerCase());
}

/**
 * 「隐藏连接」用的正则。用户输入随时可能是半截的非法正则，编译失败时返回 null
 * 表示不过滤，而不是把整张表清空。
 */
export function buildHideRegExp(settings: ConnectionSettings): RegExp | null {
  if (!settings.hideEnabled) return null;
  const pattern = settings.hideRegex.trim();
  if (!pattern) return null;
  try {
    return new RegExp(pattern, 'i');
  } catch {
    return null;
  }
}

/** 隐藏正则和关键字。列筛选另外在 applyColumnFilters 里做 */
export function filterConns(conns: FormattedConn[], keyword: string, hideRegExp: RegExp | null) {
  let result = conns;

  if (hideRegExp) {
    result = result.filter(
      (conn) => !(conn.chains.some((hop) => hideRegExp.test(hop)) || hideRegExp.test(conn.rule)),
    );
  }

  if (keyword !== '') {
    result = result.filter((conn) =>
      [
        conn.host,
        conn.source,
        conn.sourcePort,
        conn.destinationIP,
        conn.chainsFull,
        conn.rule,
        conn.type,
        conn.network,
        conn.process,
      ].some((field) => hasSubstring(field, keyword)),
    );
  }

  return result;
}

/** 列 id 到选中取值的映射。没有键或空数组都表示这一列不筛选 */
export type ColumnFilters = Record<string, string[]>;

/** 生效中的列筛选，取值转成 Set 方便每秒对整张表做匹配 */
export type ActiveColumnFilter = {
  column: ConnectionColumn;
  values: Set<string>;
};

export function toActiveColumnFilters(
  filters: ColumnFilters,
  columns: ConnectionColumn[],
): ActiveColumnFilter[] {
  const result: ActiveColumnFilter[] = [];
  for (const column of columns) {
    const values = filters[column.id];
    if (column.filterValues && values && values.length > 0) {
      result.push({ column, values: new Set(values) });
    }
  }
  return result;
}

/** 列与列之间是「且」，同一列的多个取值之间是「或」。skipColumnId 用来算该列自己的候选项 */
export function applyColumnFilters(
  conns: FormattedConn[],
  filters: ActiveColumnFilter[],
  skipColumnId?: string,
): FormattedConn[] {
  const list = skipColumnId ? filters.filter((f) => f.column.id !== skipColumnId) : filters;
  if (list.length === 0) return conns;
  return conns.filter((conn) =>
    list.every(({ column, values }) => column.filterValues!(conn).some((v) => values.has(v))),
  );
}

export type ColumnFilterOption = {
  value: string;
  /** 显示文字，缺省为 value。来源列用它显示客户端标签 */
  label?: string;
  count: number;
  section?: FilterSection;
};

const SECTION_ORDER: Record<FilterSection, number> = { group: 0, node: 1 };
// 计数为 0 的已选项不知道属于哪一段，排在最后
const sectionRank = (o: ColumnFilterOption) => (o.section ? SECTION_ORDER[o.section] : 2);

/**
 * 列筛选面板的候选项：conns 里该列出现过的取值及连接数，先按分段再按名字排序。
 * 按数量排序的话，实时数据每秒都会让列表跳动。已选中但当前没有连接的取值也列出来（计数为 0），
 * 否则用户没法取消勾选它。
 */
export function collectFilterOptions(
  conns: FormattedConn[],
  column: ConnectionColumn,
  selected: string[],
): ColumnFilterOption[] {
  const { filterValues, filterSection } = column;
  if (!filterValues) return [];

  const options = new Map<string, ColumnFilterOption>();
  for (const conn of conns) {
    for (const value of filterValues(conn)) {
      const option = options.get(value);
      if (option) {
        option.count += 1;
      } else {
        options.set(value, { value, count: 1, section: filterSection?.(value, conn) });
      }
    }
  }
  for (const value of selected) {
    if (!options.has(value)) options.set(value, { value, count: 0 });
  }

  const compareValue = column.compareFilterValue;
  return [...options.values()].sort(
    (a, b) =>
      sectionRank(a) - sectionRank(b) ||
      (compareValue ? compareValue(a.value, b.value) : a.value.localeCompare(b.value)),
  );
}

export function sortConns(conns: FormattedConn[], sort: SortState): FormattedConn[] {
  const column = CONNECTION_COLUMN_MAP[sort.key];
  if (!column || column.sortable === false) return conns;

  const key = column.sortKey ?? sort.key;
  const factor = sort.dir === 'desc' ? -1 : 1;
  return [...conns].sort((a, b) => {
    if (column.compare) return column.compare(a, b) * factor;
    const x = (a as any)[key];
    const y = (b as any)[key];
    if (column.numeric) return (Number(x) - Number(y)) * factor;
    return String(x ?? '').localeCompare(String(y ?? '')) * factor;
  });
}

function parseIPv4(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (let i = 0; i < 4; i++) {
    const part = parts[i];
    if (part.length === 0 || part.length > 3) return null;
    if (part.length > 1 && part.charCodeAt(0) === 48) return null;
    let octet = 0;
    for (let j = 0; j < part.length; j++) {
      const code = part.charCodeAt(j) - 48;
      if (code < 0 || code > 9) return null;
      octet = octet * 10 + code;
    }
    if (octet > 255) return null;
    value = value * 256 + octet;
  }
  return value;
}

function parseHexGroup(group: string): number | null {
  if (group.length === 0 || group.length > 4) return null;
  let value = 0;
  for (let i = 0; i < group.length; i++) {
    const code = group.charCodeAt(i);
    let digit: number;
    if (code >= 48 && code <= 57) digit = code - 48;
    else if (code >= 65 && code <= 70) digit = code - 55;
    else if (code >= 97 && code <= 102) digit = code - 87;
    else return null;
    value = (value << 4) | digit;
  }
  return value;
}

function parseIPv6Parts(parts: string[], allowEmbeddedIPv4: boolean): number[] | null {
  const nums: number[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (allowEmbeddedIPv4 && i === parts.length - 1 && part.includes('.')) {
      const v4 = parseIPv4(part);
      if (v4 === null) return null;
      nums.push((v4 >>> 16) & 0xffff, v4 & 0xffff);
    } else {
      const group = parseHexGroup(part);
      if (group === null) return null;
      nums.push(group);
    }
  }
  return nums;
}

function parseIPv6(ip: string): { groups: number[]; zone: string } | null {
  if (!ip.includes(':')) return null;

  let addr = ip;
  let zone = '';
  const zoneIndex = ip.indexOf('%');
  if (zoneIndex !== -1) {
    zone = ip.slice(zoneIndex + 1);
    if (zone.length === 0) return null;
    addr = ip.slice(0, zoneIndex);
  }

  const doubleColon = addr.indexOf('::');
  if (doubleColon === -1) {
    const groups = parseIPv6Parts(addr.split(':'), true);
    if (!groups || groups.length !== 8) return null;
    return { groups, zone };
  }

  if (addr.indexOf('::', doubleColon + 2) !== -1) return null;

  const leftStr = addr.slice(0, doubleColon);
  const rightStr = addr.slice(doubleColon + 2);
  const left = leftStr ? parseIPv6Parts(leftStr.split(':'), false) : [];
  const right = rightStr ? parseIPv6Parts(rightStr.split(':'), true) : [];
  if (!left || !right) return null;

  const missing = 8 - left.length - right.length;
  if (missing < 1) return null;

  const groups = new Array<number>(8);
  for (let i = 0; i < left.length; i++) groups[i] = left[i];
  for (let i = 0; i < missing; i++) groups[left.length + i] = 0;
  for (let i = 0; i < right.length; i++) groups[left.length + missing + i] = right[i];
  return { groups, zone };
}

type ParsedIP =
  | { kind: 0; v4: number }
  | { kind: 1; groups: number[]; zone: string }
  | { kind: 2 }
  | { kind: 3 };

function parseIP(value: string): ParsedIP {
  if (value === '') return { kind: 3 };
  const v4 = parseIPv4(value);
  if (v4 !== null) return { kind: 0, v4 };
  const v6 = parseIPv6(value);
  if (v6 !== null) return { kind: 1, groups: v6.groups, zone: v6.zone };
  return { kind: 2 };
}

/**
 * Compares two IP strings numerically: IPv4 before IPv6, followed by non-IP
 * strings (lexicographically) and empty strings last.
 */
export function compareIP(a: string, b: string): number {
  if (a === b) return 0;
  const pa = parseIP(a);
  const pb = parseIP(b);
  if (pa.kind !== pb.kind) return pa.kind - pb.kind;
  if (pa.kind === 0 && pb.kind === 0) return pa.v4 - pb.v4;
  if (pa.kind === 1 && pb.kind === 1) {
    for (let i = 0; i < 8; i++) {
      const diff = pa.groups[i] - pb.groups[i];
      if (diff !== 0) return diff;
    }
    return pa.zone.localeCompare(pb.zone) || a.localeCompare(b);
  }
  return a.localeCompare(b);
}

// getNameFromSource runs per connection per second; compile each pattern once.
// No `g` flag: a cached RegExp with `g` would make `.test` stateful (lastIndex).
// An invalid pattern (e.g. half-typed in the settings form) caches as null and
// matches nothing instead of throwing during render.
const sourceRegExpCache = new Map<string, RegExp | null>();
function getSourceRegExp(reg: string): RegExp | null {
  const cached = sourceRegExpCache.get(reg);
  if (cached !== undefined) return cached;
  let regExp: RegExp | null;
  try {
    regExp = new RegExp(reg.slice(1));
  } catch {
    regExp = null;
  }
  sourceRegExpCache.set(reg, regExp);
  return regExp;
}

export function getNameFromSource(
  source: string,
  sourceMap: SourceMapItem[],
  defaultVal?: string,
): string {
  let sourceName = defaultVal ?? source;

  sourceMap.forEach(({ reg, name }) => {
    if (!reg) return;

    if (reg.startsWith('/')) {
      if (name && getSourceRegExp(reg)?.test(source)) {
        sourceName = `${name}(${source})`;
      }
    } else if (source === reg && name) {
      sourceName = `${name}(${source})`;
    }
  });

  return sourceName;
}

// applySourceNames labels each connection's `source` with the client tag that
// matches its sourceIP. The stream keeps `source` as the raw `ip:port` and
// reuses it across ticks, so tags must be applied here to reach connections
// that were already open when a tag was added or edited.
export function applySourceNames(
  conns: FormattedConn[],
  sourceMap: SourceMapItem[],
): FormattedConn[] {
  if (!sourceMap.some((item) => item.reg && item.name)) return conns;
  return conns.map((conn) => {
    const raw = `${conn.sourceIP}:${conn.sourcePort}`;
    const source = getNameFromSource(conn.sourceIP, sourceMap, raw);
    return source === raw ? conn : { ...conn, source };
  });
}

// formatDistance's output only depends on the elapsed time rounded to whole
// minutes, but computing it is relatively expensive and it runs per visible
// row per second — cache by (locale, minutes).
const elapsedTextCache = new Map<string, string>();
export function formatElapsed(ms: number, locale: Locale): string {
  const minutes = Math.round(ms / 60000);
  const key = `${locale.code}:${minutes}`;
  let text = elapsedTextCache.get(key);
  if (text === undefined) {
    text = formatDistance(minutes * 60000, 0, { locale });
    elapsedTextCache.set(key, text);
  }
  return text;
}

/** chains 数组是从末端节点往外层策略组排的，展示时反过来读更顺 */
export function formatFullChain(chains: string[]): string {
  return [...chains].reverse().join(' → ');
}

const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

/**
 * 把 `host:port` 拆成可截断的头部和固定显示的尾部（TLD 加端口）。
 *
 * 域名的身份信息在末尾，从尾部截断会先截掉 `.com` 和端口，剩下的子域名反而
 * 区分不出站点；拆开后头部过长只截断头部，`.com:443` 始终可见。IP 字面量和无点
 * 主机名没有可钉住的尾部，返回空 tail，由 CSS 按普通文本截断。
 */
export function splitHostTail(host: string): { head: string; tail: string } {
  // IPv6 字面量里有多个冒号，不能按冒号找端口
  if ((host.match(/:/g) ?? []).length > 1) return { head: host, tail: '' };

  const portIndex = host.lastIndexOf(':');
  const hostname = portIndex >= 0 ? host.slice(0, portIndex) : host;
  const port = portIndex >= 0 ? host.slice(portIndex) : '';

  if (IPV4_RE.test(hostname)) return { head: host, tail: '' };

  const labels = hostname.split('.');
  if (labels.length < 2) return { head: host, tail: '' };

  return {
    head: labels.slice(0, -1).join('.'),
    tail: `.${labels[labels.length - 1]}${port}`,
  };
}

function getOutboundType(node: string): string {
  if (node === 'DIRECT') return 'Direct';
  if (node.startsWith('REJECT') || node === 'PASS') return 'Reject';
  return 'Proxy';
}

export function formatConnectionDataItem(
  item: ConnectionItem,
  prevKv: Record<string, FormattedConn>,
  now: number,
): FormattedConn {
  const { id, upload, download, start, chains, rule, rulePayload, metadata } = item;
  const prev = prevKv[id];

  if (prev) {
    return {
      ...prev,
      upload,
      download,
      start: now - prev.startTime,
      downloadSpeedCurr: download - prev.download,
      uploadSpeedCurr: upload - prev.upload,
      raw: item,
    };
  }

  const {
    host,
    destinationPort,
    destinationIP,
    remoteDestination,
    network,
    type,
    sourceIP,
    sourcePort,
    process,
    processPath,
    sniffHost,
  } = metadata;
  const host2 = host || destinationIP;
  const startTime = new Date(start).valueOf();
  const chainList = Array.isArray(chains) ? chains : [];
  const chainNode = chainList[0] ?? '';
  const chainGroup = chainList.length > 1 ? chainList[chainList.length - 1] : '';
  const processName = process ?? processPath?.replace(/^.*[/\\](.*)$/, '$1');

  return {
    id,
    upload,
    download,
    start: now - startTime,
    startTime,
    chains: chainList,
    chainNode,
    chainGroup,
    chainsFull: formatFullChain(chainList),
    outboundType: getOutboundType(chainNode),
    rule: !rulePayload ? rule : `${rule} :: ${rulePayload}`,
    ...metadata,
    host: `${host2}:${destinationPort}`,
    sniffHost: sniffHost || '-',
    type: `${type}(${network})`,
    source: `${sourceIP}:${sourcePort}`,
    downloadSpeedCurr: 0,
    uploadSpeedCurr: 0,
    process: processName || '-',
    destinationIP: remoteDestination || destinationIP || host,
    raw: item,
  };
}
