import { useCallback, useEffect, useState } from 'react';

import { AdvisorPage } from './AdvisorPage';
import { BusinessLab } from './BusinessLab';
import { BusinessPortal } from './BusinessPortal';
import { sections, type Section } from './BusinessAccount';
import { ApplicationPage } from './ApplicationPage';
import { readLogin, saveLogin } from './businessClient';
import type { AuthSession } from './types';

function navigate(path: string) {
  window.history.pushState({}, '', path);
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
    return <BusinessPortal section={section} />;
  }

  if ((path === '/advisor' || path === '/apply') && !session) {
    return <BusinessPortal key={path} loginFor={path === '/advisor' ? '智能客服' : '投保流程'} />;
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

  return <BusinessPortal />;
}
