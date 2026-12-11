import { useEffect, useState } from 'react';
import { Alert, Button, Modal, Spin } from 'antd';
import { business, BusinessError, errorText, money, readLogin } from './businessClient';
import { CATEGORY_LABELS } from './categoryLabels';
import type { Product } from './types';
import seeds from './pricingTemplates.json';

type Choice = number | {label: string; value: string | number};
interface PricingField { key: string; label: string; type: string; required: boolean; min?: number; max?: number; options?: Choice[] }
interface Template { schema_version: string; scenario: string; schema: { fields: PricingField[] } }
interface Quote { quote_id: string; annual_premium: string; warnings: string[]; expires_at: string }
const fallbacks: Record<string,{version:string;fields:PricingField[]}> = seeds;
const optValue = (o: Choice) => typeof o === 'number' ? o : o.value;

export function ProductFlow({ id, close, signIn }: { id: number; close: () => void; signIn: () => void }) {
  const [product, setProduct] = useState<Product>();
  const [fields, setFields] = useState<PricingField[]>([]);
  const [scenario, setScenario] = useState('');
  const [answers, setAnswers] = useState<Record<string,string|number>>({});
  const [error, setError] = useState('');
  const [pricingError,setPricingError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready,setReady] = useState(false);
  const [quote, setQuote] = useState<Quote>();
  const [orderNo, setOrderNo] = useState('');
  useEffect(() => {
    let active = true;
    business<Product>('/products/'+id).then(p => { if(active) setProduct(p); }).catch(e=>{if(active)setError(errorText(e));});
    business<Template>('/products/'+id+'/pricing-schema').then(t => {
      if(!active)return;
      const seed=fallbacks[id];
      const fields = seed?.version === t.schema_version && t.schema.fields.length===1
        ? seed.fields : t.schema.fields;
      setFields(fields); setScenario(t.scenario);
      const values:Record<string,string|number>={};
      fields.forEach(f=>{if(f.options?.length)values[f.key]=optValue(f.options[0]);});
      setAnswers(values);
    }).catch(e=>{if(active)setPricingError(e instanceof BusinessError && e.status===404 ? '该产品暂未开放在线试算。' : errorText(e));})
    .finally(()=>{if(active)setReady(true);});
    return ()=>{active=false};
  },[id]);
  async function calculate() {
    setBusy(true);setError('');setQuote(undefined);
    try { setQuote(await business<Quote>('/premium/calculate','POST',{product_id:id,scenario,answers})); }
    catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  async function order(){
    if(!quote)return;
    if(!readLogin()){signIn();return;}
    setBusy(true);setError('');
    try{
      const result=await business<{order_number:string}>('/orders','POST',{
        quote_ids:[quote.quote_id],idempotency_key:'portal-'+quote.quote_id,
      },true);
      setOrderNo(result.order_number);
    }catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  return <Modal open onCancel={close} footer={null} width={670} title={product?.name ?? '产品详情'}>
    <div className="biz-form">
      {error && <Alert type="error" message={error}/>}
      {product && <><p className="biz-muted">{product.insurer} · {CATEGORY_LABELS[product.category]}</p>
        <p>{product.description}</p><p>适合人群　{product.target_group || '以产品条款为准'}</p>
        <div className="biz-chips">{product.highlights?.map(h=><span key={h}>{h}</span>)}</div>
        <p className="biz-muted">参考年保费 {money(product.min_premium)} 起</p></>}
      {!ready && <Spin/>}{pricingError && <p>{pricingError}</p>}
      {fields.length>0 && <form onSubmit={e=>{e.preventDefault();void calculate();}}>
        <h3>保费试算</h3><div className="biz-fields">{fields.map(f=><label key={f.key}>{f.label}
          {f.options?.length ? <select disabled={busy || !!orderNo} value={answers[f.key]??''} onChange={e=>{
            const selected=f.options!.find(o=>String(optValue(o))===e.target.value)!;
            setAnswers({...answers,[f.key]:optValue(selected)});setQuote(undefined);
          }}>{f.options.map(o=><option key={String(optValue(o))} value={optValue(o)}>{typeof o==='number'?o.toLocaleString():o.label}</option>)}</select> :
          <input type={['number','integer','money'].includes(f.type)?'number':'text'} required={f.required}
            min={f.min} max={f.max} placeholder={f.min!==undefined?f.min+' 至 '+f.max:'请输入'} disabled={busy || !!orderNo}
            value={answers[f.key]??''} onChange={e=>{setAnswers({...answers,[f.key]:e.target.type==='number' && e.target.value!==''?Number(e.target.value):e.target.value});setQuote(undefined);}}/>}
        </label>)}</div><Button type="primary" htmlType="submit" loading={busy} disabled={!!orderNo}>计算年保费</Button></form>}
      {quote && <div className="biz-offer"><span>试算年保费</span><strong>{money(quote.annual_premium)}</strong>
        <small>{quote.warnings[0]}</small>{orderNo?<p>订单已创建 · {orderNo}　<a href="/account/orders">查看订单</a></p>:
        <Button onClick={order} loading={busy}>确认创建订单</Button>}</div>}
    </div></Modal>
}
