import { useEffect, useState } from 'react';
import { FilePdfOutlined, StarFilled, StarOutlined } from '@ant-design/icons';
import { business, BusinessError } from '../../shared/api/businessClient';
import { Currency, Insurer, MarketIcon, ProductLine, categoryText } from '../../shared/ui/MarketParts';
import { InsuranceIcon } from '../../shared/ui/InsuranceIcon';
import type { Product } from '../../shared/model/types';

type Props = {
  product: Product;
  inBasket: boolean;
  favorite: boolean;
  onCompare: () => void;
  onFavorite: () => void;
  showProduct: (id:number) => void;
};

export function Compare({pair,showProduct}: {pair:Product[];showProduct:Props['showProduct']}) {
  const facts = [
    ['产品名称', (p:Product) => <b>{p.name}</b>],
    ['参考年保费', (p:Product) => <Currency value={p.min_premium} annual/>],
    ['适用人群', (p:Product) => p.target_group],
    ['保险公司', (p:Product) => p.insurer],
    ['保障概览', (p:Product) => p.description],
    ['产品特点', (p:Product) => p.highlights?.join('、')],
  ] as const;
  return <div className="pair-view">
    {facts.map(([label,render])=><div className="pair-fact" key={label}>
      <div>{label}</div>{pair.map(p=><div key={p.id}>{render(p)||'未提供'}</div>)}
    </div>)}
    <div className="pair-fact pair-actions"><div/>{pair.map(p=><button key={p.id} aria-label={'查看详情，'+p.name} onClick={()=>showProduct(p.id)}>查看详情</button>)}</div>
    <p>起价对应的年龄、保额及保障范围可能不同，请以实际试算为准。</p>
  </div>;
}

export function ProductSheet({product:p, favorite, onFavorite, inBasket, onCompare, showProduct}: Props) {
  const [pricing,setPricing]=useState<'loading'|'available'|'missing'|'error'>('loading');
  const [tab,setTab]=useState('保险详情');
  useEffect(()=>{
    let current=true;
    business<{schema:{fields:unknown[]}}>('/products/'+p.id+'/pricing-schema')
      .then(data=>{if(current)setPricing(data.schema?.fields?.length?'available':'missing');})
      .catch(e=>{if(current)setPricing(e instanceof BusinessError&&e.status===404?'missing':'error');});
    return ()=>{current=false;};
  },[p.id]);

  const advisor='/advisor?product='+encodeURIComponent(p.name);
  return <>
    <header className="product-head">
      <Insurer name={p.insurer}/>
      <h2>{p.name}</h2><Currency value={p.min_premium} annual/>
      <p><ProductLine p={p}/></p>
      <button className={inBasket?'':'solid'} aria-pressed={inBasket} onClick={onCompare}>{inBasket?'移出对比':'加入对比'}</button>
    </header>
    <div className="product-tabs" role="group" aria-label="切换产品信息">
      {['保险详情','投保须知','产品条款'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}
    </div>
    <div className="product-info">
      {tab==='保险详情' ? <>
        <dl className="product-facts">
          <div><dt><InsuranceIcon name="policies"/>保障范围</dt><dd>{p.highlights?.[0] || '详见条款'}</dd></div>
          <div><dt><MarketIcon name="person"/>适用人群</dt><dd>{p.target_group || '详见条款'}</dd></div>
          <div><dt><InsuranceIcon name="plans"/>产品类型</dt><dd>{categoryText(p.category)}</dd></div>
        </dl>
        <h3>产品简介</h3>
        <p>{p.description || p.highlights?.join('、') || '详见产品条款'}</p>
      </> : tab==='投保须知' ? <>
        <h3>适用人群</h3><p>{p.target_group||'请查阅完整条款'}</p>
        <h3>保费与投保条件</h3>
        <p>页面价格为参考起价。请核对具体投保年龄、职业限制和健康告知要求。</p>
        <a href={advisor}><InsuranceIcon name="advisor"/> 咨询这款产品的投保条件</a>
      </> : <>
        <h3>条款文件</h3>
        <p><FilePdfOutlined/> {p.clause_name || '暂无对应的条款文件'}</p>
        <a href={advisor+'&topic=clause'}><InsuranceIcon name="advisor"/> 向智能顾问查询条款及引用来源</a>
      </>}
    </div>
    <div className="sheet-footer">
      {pricing==='missing' && <span>暂未开放在线试算</span>}
      {pricing==='error' && <span>试算状态加载失败，打开详情重试</span>}
      {tab==='保险详情' && <a href={advisor}><InsuranceIcon name="advisor"/> 咨询智能顾问</a>}
    </div>
    <div className="product-actions">
      <button className="solid" onClick={()=>showProduct(p.id)} aria-haspopup="dialog">
        {pricing==='available'?'试算并投保':'查看产品详情'}
      </button>
      <button aria-pressed={favorite} onClick={onFavorite} title="收藏仅保存在当前浏览器">
        {favorite?<StarFilled/>:<StarOutlined/>}{favorite?'已收藏':'收藏'}
      </button>
    </div>
  </>;
}
