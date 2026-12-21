import fosun from '../../assets/insurers/fosun.png';
import trustlife from '../../assets/insurers/trustlife.png';
import zhongan from '../../assets/insurers/zhongan.png';
import cpic from '../../assets/insurers/cpic.png';
import nci from '../../assets/insurers/nci.png';
import picc from '../../assets/insurers/picc.png';
import aviva from '../../assets/insurers/aviva.jpeg';
import type { Product } from '../model/types';
import { CATEGORY_LABELS } from '../model/categoryLabels';

export const marketCategories: Record<string, string> = {
  critical_illness: '重疾险', medical: '医疗险', accident: '意外险', life: '寿险',
};

export function categoryText(key: string) {
  return marketCategories[key] || CATEGORY_LABELS[key] || key;
}

export function Currency({value, annual = false}: {value?: number | string | null; annual?: boolean}) {
  if (value == null || !Number.isFinite(Number(value))) return <>—</>;
  return <span className="policy-price"><span>¥</span>{Number(value).toLocaleString('zh-CN', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  })}{annual && <small> / 年起</small>}</span>;
}

// Sources: fosun-uhi.com, trustlife.com, zhongan.com, cpic.com.cn,
// newchinalife.com, picc.com.cn and aviva-cofco.com.cn.
const carriers: Record<string,string> = {
  '复星联合健康保险':fosun,
  '信美人寿相互保险社':trustlife,
  '众安保险':zhongan,
  '太平洋人寿':cpic,
  '太平洋财险':cpic,
  '新华人寿':nci,
  '中国人保财险':picc,
  '中英人寿':aviva,
};

export function Insurer({name,compact=false}:{name:string;compact?:boolean}) {
  const logo=Object.prototype.hasOwnProperty.call(carriers,name) ? carriers[name] : undefined;
  return <span className={'carrier'+(compact?' carrier-compact':'')} title={name} data-company={name}>
    {logo && <img src={logo} alt={compact ? name : ''}/>}
    {(!logo || !compact) && <b>{name}</b>}
  </span>;
}

const icons = {
  all:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  medical:'M5 6h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM9 6V3h6v3m-3 4v7m-3.5-3.5h7',
  critical_illness:'M12 2 3 5v6c0 5 5 9 9 11 4-2 9-6 9-11V5L12 2Zm0 5v8m-4-4h8',
  accident:'M2 12a10 9 0 0 1 20 0c-3-2-5-2-7 0-2-2-4-2-6 0-2-2-5-2-7 0Zm10 0v7a2 2 0 0 1-4 0m4-16V1',
  life:'M12 21 4 13C-2 6 7 0 12 6c5-6 14 0 8 7l-8 8ZM9 11l2 2 4-4',
  scale:'M12 2v18m-6 1h12M2 6h20M6 6l-4 8h8L6 6Zm12 0-4 8h8l-4-8ZM2 14c1 4 7 4 8 0m4 0c1 4 7 4 8 0',
  person:'M16.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM3 21a9 7 0 0 1 18 0',
};
export function MarketIcon({name, size=22}: {name: string; size?: number}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name as keyof typeof icons] || icons.all}/></svg>;
}

export function ProductLine({p}: {p:Product}) {
  return <>{categoryText(p.category)}{p.highlights?.length ? ' · '+p.highlights.slice(0,2).join('、') : ''}</>;
}
