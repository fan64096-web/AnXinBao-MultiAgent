import dayjs from 'dayjs';
import { useEffect, useState } from 'react';
import { DatePicker, Empty, Grid, Pagination, Select, Tooltip } from 'antd';
import { CheckCircleOutlined, CheckOutlined, ClockCircleOutlined, CloseCircleOutlined, CopyOutlined } from '@ant-design/icons';
import type { Product } from '../../shared/model/types';
import type { Entry } from './BusinessAccount';
import { Currency, Insurer, categoryText, marketCategories } from '../../shared/ui/MarketParts';
import type { Section } from './accountSections';
import './orderList.css';

type Props = {
  section:Section;
  policies:Entry[];
  records:Entry[];
  products:Map<number,Product>;
  query:string;
  titleOf:(row:Entry)=>string;
  labels:Record<string,string>;
  disabled:boolean;
  filter:string;
  setFilter:(value:string)=>void;
  onDetails:(row:Entry, pay?:boolean)=>void;
  onCancel:(row:Entry)=>void;
};

function Reference({value,label}: {value:string;label:string}) {
  const [copy,setCopy]=useState('');
  return <div className="order-code">{label}：
    <span title={value} translate="no">{value}</span>
    <Tooltip title={copy||'复制'+label}>
      <button aria-label={'复制'+label+' '+value} onMouseLeave={()=>setCopy('')} onClick={async()=>{
        try { await navigator.clipboard.writeText(value); setCopy('已复制'); }
        catch { setCopy('复制失败，请在详情中长按编号复制'); }
      }}>{copy==='已复制'?<CheckOutlined/>:<CopyOutlined/>}</button>
    </Tooltip>
  </div>;
}

function date(value?:string) {
  if(!value)return '';
  const d=new Date(value);
  if(Number.isNaN(d.getTime()))return '';
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}

function coveragePeriod(row:Entry) {
  const start=date(row.effective_at);
  const end=date(row.expires_at);
  if (start && end) return start+' 至 '+end;
  if (end) return '至 '+end;
  return start ? start+' 起' : '—';
}

function masked(value?:string) {
  if(!value)return '—';
  return value[0]+'*'+(value.length>2?value.slice(-1):'');
}

export function AccountList({section,records,policies,products,query,titleOf,labels,disabled,filter,setFilter,onDetails,onCancel}:Props) {
  const desktop=Grid.useBreakpoint().md;
  const orders=section==='orders', plans=section==='plans', claims=section==='claims';
  const [policyId,setPolicyId]=useState('all');
  const config={
    orders:{noun:'订单',amount:'订单金额',date:'下单日期',tabs:['all','pending_payment','insured','cancelled']},
    policies:{noun:'保单',amount:'保费',date:'生效日期',tabs:['all','active','pending','expired','terminated']},
    claims:{noun:'理赔',amount:'申请金额',date:'提交日期',tabs:['all','submitted','reviewing','approved','rejected','paid']},
    plans:{noun:'方案',amount:'年缴预算',date:'',tabs:['all','uninsured','applying','insured']},
  }[section];
  const {noun,tabs}=config;
  const [category,choose]=useState('all');
  const [dates,range]=useState<string[]>([]);
  const [page,go]=useState(1);
  const [size,resize]=useState(10);
  useEffect(()=>go(1),[query,filter]);
  const keyword=query.trim().toLowerCase();
  const filtered=records.map(row=>{
    const policy=claims ? policies.find(p=>row.policy_id || row.policy?.id
      ? p.id===(row.policy_id||row.policy?.id) : !!row.policy?.policy_number && p.policy_number===row.policy.policy_number) : undefined;
    const productId=policy?.product_id??row.product_id;
    const ids=productId!=null?[productId]:(row.items||[]).map(item=>item.product_id);
    const items=ids.map(id=>products.get(Number(id))).filter((p):p is Product=>!!p);
    const insurers=[...new Set(items.map(p=>p.insurer))];
    const categories=[...new Set(items.map(p=>p.category))];
    const names=(row.items||[]).map(item=>item.product?.name||products.get(Number(item.product_id))?.name||item.product_name);
    const subtitle=plans?names.filter(Boolean).join('、'):claims?policy?.product?.name||items[0]?.name:
      categories.map(categoryText).join('、');
    const when=orders?row.created_at:claims?row.submitted_at:row.effective_at;
    return {row,insurers,subtitle,when,categories,policy};
  }).filter(({row,insurers,categories,subtitle,when,policy})=>{
    const created=date(when);
    return (category==='all'||categories.some(c=>c===category)) &&
      (policyId==='all'||policyId===(row.policy_id||row.policy?.id||policy?.id)) &&
      ((!dates[0]||created>=dates[0])&&(!dates[1]||!!created&&created<=dates[1])) &&
      [titleOf(row),subtitle,row.order_number,row.policy_number,row.policy?.policy_number,row.claim_number,
        row.application_no,...insurers].join(' ').toLowerCase().includes(keyword);
  });
  const visible=filtered.filter(({row})=>filter==='all'||row.status===filter);
  const hasHolder=visible.some(({row})=>row.holder_name);
  const hasTerm=section==='policies'||visible.some(({row})=>row.effective_at||row.expires_at);
  const current=Math.max(1,Math.min(page,Math.ceil(visible.length/size)));
  const resetPage=()=>go(1);
  return <>
    <div className="order-filters">
      <div className="order-status-tabs" data-section={section} role="group" aria-label={"按"+noun+"状态筛选"}>
        {tabs.map(k=><button key={k} aria-pressed={filter===k} onClick={()=>{setFilter(k);resetPage();}}>
          {labels[k]||'全部'} ({k==='all'?filtered.length:filtered.filter(({row})=>row.status===k).length})
        </button>)}
      </div>
      <div className="order-conditions">
        {claims ? <Select aria-label="按保单筛选" value={policyId} onChange={v=>{setPolicyId(v);resetPage();}}
          popupMatchSelectWidth={desktop?false:true} options={[{value:'all',label:'所有保单'},...policies.map(p=>({
            value:p.id,label:[p.product?.name,p.policy_number].filter(Boolean).join(' · ')}))]}/> :
        <Select aria-label="保险类型"  prefix="保险类型" value={category} onChange={value=>{choose(value);resetPage();}}
          options={Object.entries({all:'全部',...marketCategories}).map(([value,label])=>({value,label}))}/>}
        {!plans && (desktop ? <DatePicker.RangePicker value={[dates[0]?dayjs(dates[0]):null,dates[1]?dayjs(dates[1]):null]} prefix={config.date} format="YYYY-MM-DD" placeholder={['开始日期','结束日期']}
          onChange={(_,values)=>{range(values);resetPage();}}/> :
          <div className="mobile-dates">
            <label>{config.date}起<input type="date" value={dates[0]||''} max={dates[1]||undefined} onChange={e=>{range([e.target.value,dates[1]||'']);resetPage();}}/></label>
            <label>{config.date}止<input type="date" value={dates[1]||''} min={dates[0]||undefined} onChange={e=>{range([dates[0]||'',e.target.value]);resetPage();}}/></label>
          </div>)}
      </div>
    </div>
    {!visible.length ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={records.length?'暂无符合条件的'+noun:'暂无'+noun+'记录'}>
      {!records.length && (plans ? <a href="/advisor">咨询智能顾问</a> : claims ?
        <a href="/account/policies">查看保单与理赔指引</a> : <a href="/">浏览保险产品</a>)}
    </Empty> : <div className="order-table-wrap">
      <table className="order-table">
        <thead><tr>
          <th scope="col">{noun}信息</th><th scope="col">保险公司</th>{hasHolder&&<th scope="col">投保人</th>}
          <th scope="col">{config.amount}</th><th scope="col">{noun}状态</th>
          {orders&&<th scope="col">下单时间</th>}
          {plans&&<th scope="col">已投保 / 总项数</th>}
          {claims&&<th scope="col">提交时间</th>}
          {section==='policies'&&<th scope="col">保额</th>}
          {hasTerm&&<th scope="col">保障期限</th>}<th scope="col">操作</th>
        </tr></thead>
        <tbody>
          {visible.slice((current-1)*size,current*size).map(({row,insurers,subtitle,when})=>{
            const pending=orders&&row.status==='pending_payment';
            const cancelled=['cancelled','expired','terminated','uninsured'].includes(row.status);
            const done=['insured','paid','completed','approved','active'].includes(row.status);
            const amount=orders?row.total_premium:claims?row.amount:plans?row.annual_premium_budget:row.premium_amount;
            const number=row.claim_number||row.policy_number||row.order_number;
            const tone=row.status==='rejected'?'rejected':cancelled?'off':done?'done':pending||row.status==='pending'?'due':'other';
            const title=titleOf(row);
            return <tr key={row.id}>
              <td className="order-main"><div>
                <div><button className="order-title" disabled={disabled} onClick={()=>onDetails(row)}>{title}</button>
                  <div>{subtitle}{row.simulatedAt && ' · 模拟支付'}</div>
                  {number && <Reference value={number} label={row.order_number?'订单号':noun+'号'}/>}
                  {claims && row.policy?.policy_number && <Reference value={row.policy.policy_number} label="保单号"/>}
                </div>
              </div></td>
              <td className="order-company">{insurers.length?insurers.map(name=><Insurer key={name} name={name} compact/>):'—'}</td>
              {hasHolder && <td data-label="投保人">{masked(row.holder_name)}</td>}
              <td className="order-total"><Currency value={amount}/></td>
              <td className="order-state"><span data-tone={tone}>
                {cancelled||row.status==='rejected'?<CloseCircleOutlined/>:done?<CheckCircleOutlined/>:<ClockCircleOutlined/>}{labels[row.status]||row.status}
              </span></td>
              {(orders||claims)&&<td className="order-time" data-label={orders?'下单时间':'提交时间'}>{date(when)||'—'} {when&&date(when)&&
                <time>{new Date(when).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}</time>}</td>}
              {plans&&<td data-label="已投保 / 总项数">{row.items?.filter(i=>i.status==='insured').length||0} / {row.items?.length||0}</td>}
              {section==='policies'&&<td data-label="保额"><Currency value={row.coverage_amount}/></td>}
              {hasTerm && <td data-label="保障期限">{coveragePeriod(row)}</td>}
              <td className="order-control"><div>
                {pending ? <>
                  <button disabled={disabled} onClick={()=>onDetails(row,true)}>继续支付</button>
                  <button disabled={disabled} onClick={()=>onCancel(row)}>取消订单</button>
                </> : orders && row.simulatedAt ? <a href="/account/policies">查看保单</a> :
                  <button disabled={disabled} onClick={()=>onDetails(row)}>查看详情</button>}
              </div></td>
            </tr>;
          })}
        </tbody>
      </table>
    </div>}
    <div className="order-pages"><span>共 {visible.length} 条{noun}</span>
      <Pagination current={current} pageSize={size} pageSizeOptions={[5,10,20,50]} total={visible.length}
        showSizeChanger showLessItems onChange={(p,n)=>{go(n===size?p:1);resize(n);}}/>
    </div>
  </>;
}
