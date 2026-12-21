import mark from '../../assets/brand/insurance.svg';

export function Brand({ context }: { context?: string }) {
  return (
    <a className="insurance-brand" href="/" aria-label="保险智管家首页，教学演示">
      <span className="brand-lockup">
        <img width="604" height="456" src={mark} alt="" />
        <strong translate="no">保险智管家</strong>
      </span>
      <small className="brand-demo">教学演示</small>
      {context && <span className="brand-context">{context}</span>}
    </a>
  );
}
