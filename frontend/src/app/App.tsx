import { lazy, useCallback, useEffect, useState } from 'react';

import { BusinessPortal } from './BusinessPortal';
import { sections, type Section } from '../features/account/accountSections';
import { readLogin, saveLogin } from '../shared/api/businessClient';
import type { AuthSession } from '../shared/model/types';

const AdvisorPage = lazy(() => import('../features/advisor/AdvisorPage').then(m => ({ default: m.AdvisorPage })));
const ApplicationPage = lazy(() => import('../features/application/ApplicationPage').then(m => ({ default: m.ApplicationPage })));
const BusinessLab = lazy(() => import('../features/lab/BusinessLab').then(m => ({ default: m.BusinessLab })));

function navigate(path: string, replace = false) {
  if (replace) window.history.replaceState({}, '', path);
  else window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

function applyPath(target: { productId: string; planId: string; itemId: string }) {
  const params = new URLSearchParams({
    product_id: target.productId,
    plan_id: target.planId,
    item_id: target.itemId,
  });
  return `/apply?${params.toString()}`;
}

export default function App() {
  const [path, setPath] = useState(window.location.pathname);
  const [login, setLogin] = useState(readLogin);

  useEffect(() => {
    const updatePath = () => setPath(window.location.pathname);
    window.addEventListener('popstate', updatePath);
    const updateLogin = () => setLogin(readLogin());
    window.addEventListener('business-auth', updateLogin);
    return () => {
      window.removeEventListener('popstate', updatePath);
      window.removeEventListener('business-auth', updateLogin);
    };
  }, []);

  useEffect(() => {
    const current = path.split('/')[2] as Section;
    const title = path === '/advisor' ? '智能顾问' : path === '/apply' ? '投保流程'
      : path === '/business-lab' ? '接口工作台' : sections[current]?.name || '保险商城';
    document.title = '保险智管家 · ' + title;
  }, [path]);

  const sessionExpired = useCallback(() => saveLogin(null), []);
  const session: AuthSession | null = login ? {
    user: {
      id: login.user.id,
      username: login.user.username,
      email: login.user.email,
      displayName: login.user.display_name,
    },
  } : null;

  if (path === '/business-lab') return <BusinessLab />;
  const section = path.split('/')[2] as Section;
  if (path.startsWith('/account/') && Object.prototype.hasOwnProperty.call(sections, section)) {
    return <BusinessPortal navigate={navigate} login={login} section={section} />;
  }

  if ((path === '/advisor' || path === '/apply') && !session) {
    return <BusinessPortal navigate={navigate} login={login} key={path} loginFor={path === '/advisor' ? '智能顾问' : '投保流程'} />;
  }

  if (path === '/advisor' && session) {
    return (
      <AdvisorPage
        key={session.user.id}
        session={session}
        onBack={() => navigate('/')}
        onSessionExpired={sessionExpired}
        onApplyProduct={(target) => navigate(applyPath(target))}
      />
    );
  }

  if (path === '/apply' && session) {
    return (
      <ApplicationPage
        session={session}
        onBack={() => navigate('/advisor')}
        onSessionExpired={sessionExpired}
      />
    );
  }

  return <BusinessPortal navigate={navigate} login={login} />;
}
