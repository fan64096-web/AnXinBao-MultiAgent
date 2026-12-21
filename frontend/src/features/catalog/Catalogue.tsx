import { ageRange } from './ageRange';
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Drawer, Empty, Modal, Skeleton } from 'antd';
import { ArrowRightOutlined, CloseOutlined, DeleteOutlined, DownOutlined, FilterOutlined, RedoOutlined, UpOutlined } from '@ant-design/icons';
import { business, errorText } from '../../shared/api/businessClient';
import type { Product } from '../../shared/model/types';
import { Currency, Insurer, MarketIcon, ProductLine, marketCategories } from '../../shared/ui/MarketParts';
import { Compare, ProductSheet } from './ProductSheet';
import './catalogue.css';

const ages = [[0,17],[18,30],[31,40],[41,50],[51,70]];
const feeHints = ['按参考年保费起价筛选','不超过 500 元','超过 500 元，至多 1,000 元','超过 1,000 元，至多 3,000 元','超过 3,000 元'];
const fees = ['全部','≤500元','500–1,000元','1,000–3,000元','>3,000元'];
// Default showcase order from the storefront design. Never used for pricing or product IDs.
const showcase = ['达尔文宝贝计划12号','众安尊享e生百万医疗险2026版','复星联合星相守2号长期医疗险（个人版）','太平洋小蜜蜂6号综合意外险'];
function rank(p:Product) {
  const position=showcase.indexOf(p.name);
  return position<0 ? showcase.length : position;
}
const empty = {age:0, fee:0};
type Criteria = typeof empty;

// An age band matches products covering at least one age in that band.
function matches(p: Product, {age,fee}:Criteria) {
  if (age) {
    const range = ageRange(p.target_group);
    const [low,high]=ages[age-1];
    if (!range || range.min>high || range.max<low) return false;
  }
  if (!fee) return true;
  const n=Number(p.min_premium);
  return p.min_premium!=null && Number.isFinite(n) && (n<=500?1:n<=1000?2:n<=3000?3:4)===fee;
}

function Choices({title,options,value,onChange}: {title:string;options:string[];value:number;onChange:(n:number)=>void}) {
  return <details open className="filter-block">
    <summary>{title}<UpOutlined /></summary>
    <div className="filter-options">{options.map((label,i)=>
      <button key={label} title={options===fees?feeHints[i]:'适用年龄与所选年龄段有交集'}
        aria-pressed={value===i} onClick={()=>onChange(i)}>{label}</button>)}</div>
  </details>;
}

type Props = { search:string; clearSearch:()=>void; userId?:number; showProduct:(id:number)=>void };

export function Catalogue({search,clearSearch,userId,showProduct}: Props) {
  const [products,setProducts]=useState<Product[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [revision,retry]=useState(0);
  const [category,setCategory]=useState('all');
  const [draft,setDraft]=useState(empty);
  const [filters,setFilters]=useState(empty);
  const [sort,setSort]=useState('default');
  const [selectedId,select]=useState<number>();
  const [filterOpen,setFilterOpen]=useState(false);
  const [detailOpen,setDetailOpen]=useState(false);
  const [basket,setBasket]=useState<Product[]>([]);
  const [compare,setCompare]=useState(false);
  const [folded,fold]=useState(false);
  const [notice,setNotice]=useState('');
  const list=useRef<HTMLDivElement>(null);
  const recommended=sort==='recommend';
  const storageKey='anxinbao:favorites:'+ (userId ?? 'guest');
  const [favorites,setFavorites]=useState<number[]>(()=>{
    try {
      const ids=JSON.parse(localStorage.getItem(storageKey)||'[]');
      return Array.isArray(ids) ? ids.filter(Number.isInteger) : [];
    } catch { return []; }
  });
  useEffect(()=>{
    let active=true;
    setLoading(true);
    setError('');
    const params=new URLSearchParams();
    Object.keys(marketCategories).forEach(c=>params.append('categories',c));
    params.set('limit_per_category','2');
    business<Product[]>('/products'+(recommended?'/candidates?'+params:''))
      .then(data=>{if(active)setProducts(data);})
      .catch(e=>{if(active)setError(errorText(e));})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[recommended,revision]);
  useEffect(()=>{
    list.current?.scrollTo({top:0});
  },[category,sort,filters,search]);
  useEffect(()=>{
    const desktop=matchMedia('(min-width: 1061px)');
    const update=()=>{if(desktop.matches)setDetailOpen(false);};
    desktop.addEventListener('change',update);
    return ()=>desktop.removeEventListener('change',update);
  },[]);

  const keyword=search.trim().toLowerCase();
  const eligible=products.filter(p=>matches(p,filters) &&
    (sort!=='favorites'||favorites.includes(p.id)) &&
    [p.name,p.insurer,p.description,...(p.highlights||[])].join(' ').toLowerCase().includes(keyword));
  const shown=eligible.filter(p=>category==='all'||category===p.category);
  if(sort==='default') shown.sort((a,b)=>rank(a)-rank(b));
  if(sort==='asc'||sort==='desc') shown.sort((a,b)=>{
    if(a.min_premium==null||b.min_premium==null)return Number(a.min_premium==null)-Number(b.min_premium==null);
    return (Number(a.min_premium)-Number(b.min_premium))*(sort==='asc'?1:-1);
  });
  const selected=shown.find(p=>p.id===selectedId);
  const panel=useRef<HTMLElement>(null);

  function viewDetails(id:number) {
    select(id);
    if (matchMedia('(max-width:1060px)').matches) setDetailOpen(true);
    else panel.current?.scrollTo(0,0);
  }
  function closeDetails() {
    const trigger=list.current?.querySelector<HTMLButtonElement>('[aria-current="true"] .details-label');
    select(undefined);
    setDetailOpen(false);
    requestAnimationFrame(()=>trigger?.focus({preventScroll:true}));
  }
  function viewCompared(id:number) {
    setCompare(false);
    if (!shown.some(p=>p.id===id)) reset();
    viewDetails(id);
  }

  function reset(){
    select(undefined);setCategory('all');setDraft(empty);setFilters(empty);clearSearch();setSort('default');setFilterOpen(false);
  }
  function toggleFavorite(p:Product){
    const next=favorites.includes(p.id)?favorites.filter(id=>id!==p.id):[...favorites,p.id];
    try {
      localStorage.setItem(storageKey,JSON.stringify(next));setFavorites(next);setNotice('');
      if(sort==='favorites')setDetailOpen(false);
    } catch {setNotice('无法保存收藏，请允许浏览器使用本地存储。');}
  }
  function toggleCompare(p:Product){
    const included=basket.some(item=>item.id===p.id);
    if(!included&&basket.length>=2){setNotice('最多可对比两款产品，请先移除一款。');setDetailOpen(false);fold(false);return;}
    setBasket(included?basket.filter(item=>item.id!==p.id):[...basket,p]);
    setNotice('');fold(false);setDetailOpen(false);
  }
  const filtersPanel=<>
    <h2>保险产品</h2>
    <nav aria-label="险种筛选">
      {Object.entries({all:'全部产品',...marketCategories}).map(([key,title])=>
        <button key={key} aria-pressed={category===key} onClick={()=>setCategory(key)}>
          <MarketIcon name={key} size={21}/>{title}
          <span>{loading||error?'—':key==='all'?eligible.length:eligible.filter(p=>p.category===key).length}</span>
        </button>)}
    </nav>
    <Choices title="投保年龄" options={['全部',...ages.map(([a,b])=>a+'–'+b+'岁')]} value={draft.age} onChange={age=>setDraft({...draft,age})}/>
    <Choices title="年缴保费" options={fees} value={draft.fee} onChange={fee=>setDraft({...draft,fee})}/>
    <div className="filter-buttons">
      <button onClick={reset}><RedoOutlined /> 重置</button>
      <button className="solid" onClick={()=>{setFilters(draft);setFilterOpen(false);}}>确定筛选</button>
    </div>
  </>;
  const sheet=selected && !loading && !error && <ProductSheet key={selected.id} product={selected}
    showProduct={showProduct} inBasket={basket.some(p=>p.id===selected.id)} onCompare={()=>toggleCompare(selected)}
    favorite={favorites.includes(selected.id)} onFavorite={()=>toggleFavorite(selected)}/>;
  return <section id="catalogue" className="market" data-selected={!!sheet} data-comparing={basket.length>0} aria-label="保险商城">
    <aside className="market-filters market-panel">{filtersPanel}</aside>
    <Drawer title="筛选产品" width="min(360px, 100vw)" open={filterOpen} onClose={()=>setFilterOpen(false)}>
      <div className="market-filters">{filtersPanel}</div>
    </Drawer>
    <section className="market-results market-panel" aria-label="产品列表">
      <header>
        <h1 aria-live="polite">{loading?'加载中…':error?'保险产品':'共 '+shown.length+' 款产品'}</h1>
        <button className="filter-trigger" onClick={()=>setFilterOpen(true)}><FilterOutlined />筛选{category!=='all'||filters.fee||filters.age?' ·':''}</button>
        <label className="sorter"><select aria-label="产品排序与筛选" value={sort} onChange={e=>setSort(e.target.value)}>
          <option value="default">综合排序</option><option value="recommend">只看推荐</option>
          <option value="asc">保费从低到高</option><option value="desc">保费从高到低</option><option value="favorites">我的收藏</option>
        </select><DownOutlined /></label>
      </header>
      {notice && <Alert showIcon type="info" message={notice} closable afterClose={()=>setNotice('')}/>}
      <div className="market-list" ref={list}>
        {error ? <Alert type="error" showIcon message={error} action={<Button onClick={()=>retry(n=>n+1)}>重试</Button>}/> :
          loading ? <Skeleton active paragraph={{rows:8}}/> :
          !shown.length ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={sort==='favorites'?'没有符合条件的收藏':'没有符合条件的产品'}>
            <Button onClick={reset}>清除筛选</Button></Empty> :
          shown.map(p=><article className="market-product" key={p.id} aria-current={p.id===selected?.id}>
            <Insurer name={p.insurer} compact/>
            <span className="market-summary"><b>{p.name}</b><small><ProductLine p={p}/></small></span>
            <span className="market-audience">{p.target_group}</span>
            <Currency value={p.min_premium} annual/>
            <button className="details-label" aria-label={'查看详情，'+p.name} onClick={()=>viewDetails(p.id)}>查看详情</button>
          </article>)}
      </div>
    </section>
    {sheet && !detailOpen && (
      <section ref={panel} className="market-sheet market-panel" aria-label="当前产品详情">
        <button className="sheet-close" aria-label="关闭产品详情" onClick={closeDetails}><CloseOutlined/></button>
        {sheet}
      </section>
    )}
    <Drawer title="产品详情" width="min(580px,100vw)" open={detailOpen && !!sheet} onClose={closeDetails}>
      <div className="market-sheet">{detailOpen && sheet}</div>
    </Drawer>
    {basket.length > 0 && <div className="compare-bar" data-folded={folded}>
      <button className="compare-count" aria-label={folded ? "展开对比栏" : "收起对比栏"} onClick={()=>fold(!folded)} aria-expanded={!folded}>
        <span><MarketIcon name="scale" size={26}/></span>已选择 <b>{basket.length}</b> 款产品 {folded?<UpOutlined/>:<DownOutlined/>}
      </button>
      <div className="compare-list">
        {basket.map(p=><div key={p.id}>
          <Insurer name={p.insurer} compact/>
          <div><b>{p.name}</b><Currency value={p.min_premium} annual/></div>
          <button aria-label={'移除'+p.name} onClick={()=>toggleCompare(p)}><CloseOutlined /></button>
        </div>)}
      </div>
      <button className="clear-pair" onClick={()=>{setBasket([]);setNotice('');}}><DeleteOutlined/> 清空</button>
      <button className="solid launch-pair" disabled={basket.length!==2} onClick={()=>setCompare(true)}>开始对比 <ArrowRightOutlined/></button>
    </div>}
    <Modal open={compare} title="产品对比" onCancel={()=>setCompare(false)} footer={null} width={780}>
      {basket.length===2 && <Compare pair={basket} showProduct={viewCompared}/>}
    </Modal>
  </section>;
}
