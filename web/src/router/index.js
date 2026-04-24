import { createRouter, createWebHistory } from "vue-router";
import Dashboard from "../views/Dashboard.vue";
import StockList from "../views/StockList.vue";
import Orders from "../views/Orders.vue";
import OrderDetail from "../views/OrderDetail.vue";
import Warnings from "../views/Warnings.vue";

const routes = [
  {
    path: "/",
    name: "Dashboard",
    component: Dashboard,
    meta: { title: "仪表盘" }
  },
  {
    path: "/stock",
    name: "StockList",
    component: StockList,
    meta: { title: "库存管理" }
  },
  {
    path: "/orders",
    name: "Orders",
    component: Orders,
    meta: { title: "单据管理" }
  },
  {
    path: "/orders/:id",
    name: "OrderDetail",
    component: OrderDetail,
    meta: { title: "单据详情" }
  },
  {
    path: "/warnings",
    name: "Warnings",
    component: Warnings,
    meta: { title: "预警中心" }
  }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

router.beforeEach((to, _from, next) => {
  document.title = to.meta.title ? `${to.meta.title} - 饲料管理系统` : "饲料管理系统";
  next();
});

export default router;
