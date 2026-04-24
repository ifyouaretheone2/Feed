<script setup>
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";

const router = useRouter();
const loading = ref(false);
const errorMessage = ref("");
const dashboard = ref({
  feeds: { total: 0, lowStock: 0, normal: 0 },
  orders: { today: { in: 0, out: 0, inQuantity: 0, outQuantity: 0 }, total: 0 },
  stock: { totalValue: "0" }
});

const API_BASE = "http://localhost:3001/api";

async function loadDashboard() {
  loading.value = true;
  errorMessage.value = "";
  try {
    const res = await fetch(`${API_BASE}/dashboard`);
    if (!res.ok) throw new Error("加载失败");
    dashboard.value = await res.json();
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    loading.value = false;
  }
}

onMounted(loadDashboard);
</script>

<template>
  <div class="dashboard">
    <div v-if="errorMessage" class="error">{{ errorMessage }}</div>
    <div v-if="loading" class="loading">数据加载中...</div>

    <div class="kpi-grid">
      <div class="kpi-card kpi-primary">
        <div class="kpi-icon">📦</div>
        <div class="kpi-content">
          <div class="kpi-value">{{ dashboard.feeds.total }}</div>
          <div class="kpi-label">饲料种类</div>
        </div>
      </div>

      <div class="kpi-card kpi-warning">
        <div class="kpi-icon">⚠️</div>
        <div class="kpi-content">
          <div class="kpi-value">{{ dashboard.feeds.lowStock }}</div>
          <div class="kpi-label">低库存预警</div>
        </div>
        <button v-if="dashboard.feeds.lowStock > 0" class="kpi-action" @click="router.push('/warnings')">
          查看详情
        </button>
      </div>

      <div class="kpi-card kpi-success">
        <div class="kpi-icon">📥</div>
        <div class="kpi-content">
          <div class="kpi-value">{{ dashboard.orders.today.inQuantity }}kg</div>
          <div class="kpi-label">今日入库</div>
        </div>
      </div>

      <div class="kpi-card kpi-info">
        <div class="kpi-icon">📤</div>
        <div class="kpi-content">
          <div class="kpi-value">{{ dashboard.orders.today.outQuantity }}kg</div>
          <div class="kpi-label">今日出库</div>
        </div>
      </div>

      <div class="kpi-card kpi-secondary">
        <div class="kpi-icon">💰</div>
        <div class="kpi-content">
          <div class="kpi-value">¥{{ dashboard.stock.totalValue }}</div>
          <div class="kpi-label">库存总价值</div>
        </div>
      </div>
    </div>

    <div class="action-grid">
      <div class="action-card" @click="router.push('/stock')">
        <div class="action-icon">📋</div>
        <h3>库存管理</h3>
        <p>查看所有饲料库存，支持搜索、筛选、排序</p>
      </div>

      <div class="action-card" @click="router.push('/orders')">
        <div class="action-icon">📝</div>
        <h3>单据管理</h3>
        <p>创建入库单/出库单，跟踪库存变动</p>
      </div>

      <div class="action-card" @click="router.push('/warnings')">
        <div class="action-icon">🔔</div>
        <h3>预警中心</h3>
        <p>低库存预警、缺货预测分析</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dashboard {
  padding: 0;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 20px;
  margin-bottom: 32px;
}

.kpi-card {
  background: white;
  border-radius: 12px;
  padding: 24px;
  display: flex;
  align-items: center;
  gap: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  border-left: 4px solid;
  position: relative;
  overflow: hidden;
}

.kpi-primary {
  border-left-color: #3b82f6;
}

.kpi-warning {
  border-left-color: #f59e0b;
}

.kpi-success {
  border-left-color: #10b981;
}

.kpi-info {
  border-left-color: #6366f1;
}

.kpi-secondary {
  border-left-color: #8b5cf6;
}

.kpi-icon {
  font-size: 40px;
  flex-shrink: 0;
}

.kpi-content {
  flex: 1;
}

.kpi-value {
  font-size: 28px;
  font-weight: 700;
  color: #1f2937;
  line-height: 1.2;
}

.kpi-label {
  font-size: 14px;
  color: #6b7280;
  margin-top: 4px;
}

.kpi-action {
  position: absolute;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
  background: #f59e0b;
  color: white;
  border: none;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.2s;
}

.kpi-action:hover {
  background: #d97706;
}

.action-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 20px;
}

.action-card {
  background: white;
  border-radius: 12px;
  padding: 32px;
  text-align: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  cursor: pointer;
  transition: all 0.2s ease;
  border: 2px solid transparent;
}

.action-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  border-color: #3b82f6;
}

.action-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.action-card h3 {
  margin: 0 0 8px;
  font-size: 18px;
  color: #1f2937;
}

.action-card p {
  margin: 0;
  font-size: 14px;
  color: #6b7280;
  line-height: 1.5;
}

.error {
  color: #dc2626;
  padding: 16px;
  background: #fef2f2;
  border-radius: 8px;
  margin-bottom: 16px;
}

.loading {
  color: #6b7280;
  padding: 16px;
  text-align: center;
}
</style>
