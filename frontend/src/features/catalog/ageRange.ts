export function ageRange(target?: string | null) {
  const match = /^(\d+)\s*(天|周岁|岁)?\s*[-~至—–]\s*(\d+)\s*(?:周岁|岁)/.exec(target?.trim() ?? '');
  if (!match) return undefined;
  const days = match[2] === '天';
  return {
    min: days ? 0 : Number(match[1]),
    max: Number(match[3]),
    label: (days ? match[1] + ' 天' : match[1]) + ' 至 ' + match[3] + ' 周岁',
    days,
  };
}
