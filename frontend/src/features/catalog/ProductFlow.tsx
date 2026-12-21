import { ageRange } from './ageRange';
import { useEffect, useRef, useState } from 'react';
import { CalculatorOutlined } from '@ant-design/icons';
import { Alert, Button, Modal, Spin } from 'antd';
import { business, BusinessError, errorText, money, readLogin } from '../../shared/api/businessClient';
import { CATEGORY_LABELS } from '../../shared/model/categoryLabels';
import type { Product } from '../../shared/model/types';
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
  const [ageError,setAgeError] = useState('');
  const range = ageRange(product?.target_group);
  const [scenario, setScenario] = useState('');
  const [answers, setAnswers] = useState<Record<string,string|number>>({});
  const [error, setError] = useState('');
  const [pricingError,setPricingError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready,setReady] = useState(false);
  const [quote, setQuote] = useState<Quote>();
  const [orderNo, setOrderNo] = useState('');
  const resultRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (quote || error) resultRef.current?.scrollIntoView({ block: 'nearest' });
  }, [quote, error, orderNo]);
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
    if (!readLogin()) { signIn(); return; }
    if (!Number.isInteger(id) || id < 1) { setError('请重新选择保险产品'); return; }
    setBusy(true);setError('');setQuote(undefined);
    try { setQuote(await business<Quote>('/premium/calculate','POST',{product_id:id,scenario,answers},true)); }
    catch(e){if(!readLogin())signIn();else setError(errorText(e));}finally{setBusy(false);}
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
    }catch(e){if(!readLogin())signIn();else setError(errorText(e));}finally{setBusy(false);}
  }
  function updateAnswer(key: string, value: string | number) {
    if (key === 'insured.age') setAgeError('');
    setError('');
    setAnswers(current => ({ ...current, [key]: value }));
    setQuote(undefined);
  }

  const locked = busy || !!orderNo;
  const highlights = product?.highlights?.filter(h => !product.description?.includes(h)) ?? [];
  return (
    <Modal open centered onCancel={close} footer={null} width={670} title={product?.name ?? '产品详情'}>
      <div className="biz-form">
        {product && (
          <section className="quote-summary" aria-label="产品信息">
            <div className="quote-provider">
              <span className="biz-category">{CATEGORY_LABELS[product.category]}</span>
              {product.insurer}
            </div>
            {product.description && <p>{product.description}</p>}
            <dl>
              <div><dt>适合人群</dt><dd>{product.target_group || '以产品条款为准'}</dd></div>
              <div><dt>参考年保费</dt><dd><b>{money(product.min_premium)}</b>{product.min_premium != null && ' 起'}</dd></div>
            </dl>
            {highlights.length > 0 && (
              <div className="biz-chips">{highlights.map(h => <span key={h}>{h}</span>)}</div>
            )}
          </section>
        )}
        {!ready && <Spin aria-label="正在加载试算信息…" />}
        {pricingError && <p role="status">{pricingError}</p>}
        {fields.length > 0 && (
          <form onSubmit={e => { e.preventDefault(); void calculate(); }}>
            <h3 className="quote-heading"><CalculatorOutlined aria-hidden="true" />保费试算</h3>
            <div className="biz-fields">
              {fields.map(f => (
                <label key={f.key}>{f.label}
                  {f.key === 'insured.age' ? (
                    <>
                      <input name={f.key} type="number" inputMode="numeric" required autoComplete="off"
                        min={range?.min ?? f.min ?? 0} max={range?.max ?? f.max} step={1} disabled={locked}
                        placeholder="请输入整数周岁" value={answers[f.key] ?? ''}
                        aria-invalid={!!ageError} aria-describedby="insured-age-tip"
                        onChange={e=>updateAnswer(f.key,e.target.value === '' ? '' : Number(e.target.value))}
                        onInvalid={e=>{
                          e.preventDefault();
                          const input=e.currentTarget;
                          const v=input.validity;
                          setAgeError(v.badInput || v.stepMismatch ? '年龄请填写整数周岁。' :
                            v.valueMissing ? '请填写被保险人年龄。' :
                            range ? '年龄不符合要求，该产品的投保年龄为 '+range.label+'。' : '请检查被保险人年龄。');
                          input.focus();
                        }}/>
                      <small id="insured-age-tip" role="status">{ageError ||
                        (range?.days ? '投保年龄为 '+range.label+'，未满一周岁填 0。' :
                          range && !f.label.includes('周岁') ? '投保年龄为 '+range.label+'。' : '')}</small>
                    </>
                  ) : f.options?.length ? (
                    <select name={f.key} disabled={locked} value={answers[f.key] ?? ''} onChange={e => {
                      const option = f.options?.find(o => String(optValue(o)) === e.target.value);
                      if (option !== undefined) updateAnswer(f.key, optValue(option));
                    }}>
                      {f.options.map(o =>
                        <option key={String(optValue(o))} value={optValue(o)}>
                          {typeof o === 'number' ? o.toLocaleString('zh-CN') : o.label}
                        </option>
                      )}
                    </select>
                  ) : (
                    <input name={f.key} type={['number','integer','money'].includes(f.type) ? 'number' : 'text'}
                      autoComplete="off" required={f.required} min={f.min} max={f.max} disabled={locked}
                      inputMode={f.type === 'integer' ? 'numeric' : f.type === 'money' ? 'decimal' : undefined}
                      placeholder={f.min !== undefined && f.max !== undefined ? f.min + ' 至 ' + f.max + '…' : '请输入' + f.label + '…'}
                      value={answers[f.key] ?? ''} onChange={e => {
                        const { value, type } = e.target;
                        updateAnswer(f.key, type === 'number' && value !== '' ? Number(value) : value);
                      }}
                    />
                  )}
                </label>
              ))}
            </div>
            <Button type="primary" htmlType="submit" loading={busy && !quote} disabled={!product || !!orderNo || (busy && !!quote)}>
              计算年保费
            </Button>
          </form>
        )}
        {(error || quote) && (
          <div ref={resultRef} aria-live="polite" className="biz-form quote-result">
            {error && <Alert type="error" showIcon message={error} />}
            {quote && (
              <div className="biz-offer">
                <span>试算年保费</span>
                <strong>{money(quote.annual_premium)}</strong>
                {quote.warnings?.map(warning => <small key={warning}>{warning}</small>)}
                {orderNo
                  ? <p>订单已创建 · <span translate="no">{orderNo}</span>　<a href="/account/orders">查看订单</a></p>
                  : <Button type="primary" onClick={order} loading={busy}>确认创建订单</Button>}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
