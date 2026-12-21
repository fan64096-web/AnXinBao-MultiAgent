// Simulated payments are private to this browser profile and account.
// Store no product, policy or customer details. The server remains authoritative.
export function paymentDates(key:string):Record<string,string> {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '{}');
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch { return {}; }
}

export const paymentKey = (userId:number) => 'anxinbao:demo-payments:v1:' + userId;
