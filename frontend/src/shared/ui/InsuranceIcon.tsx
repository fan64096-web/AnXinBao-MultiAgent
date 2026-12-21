import type { Section } from '../../features/account/accountSections';

const paths = {
  plans: 'M3 6.5 12 2l9 4.5-9 4.4-9-4.4Zm0 5.2 9 4.5 9-4.5M3 17l9 4.5 9-4.5',
  policies: 'M12 2 3.8 5.2v6.2c0 5 3.8 8.6 8.2 10.6 4.4-2 8.2-5.6 8.2-10.6V5.2L12 2Zm-3.6 9.6 2.4 2.5 4.9-5',
  claims: 'M7 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2M8 2h8v5H8zM9 14h6m-3-3v6',
  orders: 'M5 2.5h14v19l-3.5-2-3.5 2-3.5-2-3.5 2zM8.5 7H15m-6.5 4H15m-6.5 4H12',
  compare: 'M4 8h16l-4-4m4 12H4l4 4',
  advisor: 'M4 14v-3a8 8 0 1 1 16 0v5a4 4 0 0 1-4 4h-3M4 11h3v6H5a2 2 0 0 1-2-2v-2a2 2 0 0 1 1-2Zm16 0h-3v6h2a2 2 0 0 0 2-2v-2a2 2 0 0 0-1-2ZM10 20h3',
  calculator: 'M6 2.5h12a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2ZM8 7h8M8 12h.2m3.8 0h.2m3.8 0v4.5M8 16.5h.2m3.8 0h.2',
};

export function InsuranceIcon({ name }: { name: Section | 'compare' | 'advisor' | 'calculator' }) {
  return <svg className="insurance-icon" viewBox="0 0 24 24" width="20" height="20" fill="none"
    stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>;
}
