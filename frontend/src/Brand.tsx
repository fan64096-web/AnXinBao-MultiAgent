import mark from './anxin.svg';

export function Brand({ context }: { context?: string }) {
  return (
    <a className="anxin-brand" href="/" aria-label="安心保首页，教学演示">
      <img width="36" height="40" src={mark} alt="" />
      <strong translate="no">安心保</strong>
      <small className="brand-demo">教学演示</small>
      {context && <span>{context}</span>}
    </a>
  );
}
