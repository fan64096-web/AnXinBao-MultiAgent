export const sections = {
  plans: {name:'保险方案', path:'/insurance-plans'},
  policies: {name:'我的保单', path:'/policies'},
  claims: {name:'理赔记录', path:'/claims'},
  orders: {name:'我的订单', path:'/orders'},
};
export type Section = keyof typeof sections;
