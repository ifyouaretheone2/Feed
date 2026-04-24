<script setup>
import { ref, computed, onMounted } from "vue";

const API_BASE = "http://localhost:3001/api";

const loading = ref(false);
const errorMessage = ref("");
const warnings = ref({
  lowStockFeeds: [],
  consumptionPredictions: [],
  urgentPredictions: [],
  summary: { lowStockCount: 0, urgentCount: 0, totalFeeds: 0 }
});

function formatDate(dateStr) {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("zh-CN");
}

function getStockStatusClass(feed) {
  return feed.stockKg <= feed.safetyStockKg ? "status-warning" : "status-normal";
}

function getUrgencyClass(prediction) {
  if (prediction.isUrgent) return "urgent";
  if (prediction.isLowStock) return "warning";
  return "normal";
}

function getDaysLabel(days) {
  if (days === null) return "-";
  if (days <= 0) return "已缺货";
  if (days <= 3) return `紧急 (${days}天)`;
  if (days <= 7) return `即将缺货 (${days}天)`;
  if (days <= 30) return `${days}天后`;
  return `${days}天后`;
}

async function loadWarnings() {
  loading.value = true;
  errorMessage.value = "";
  try {
    const res = await fetch(`${API_BASE}/warnings`);
    if (!res.ok) throw new Error("加载失败");
    warnings.value = await res.json();
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    loading.value = false;
  }
}

const sortedPredictions = computed(() => {
  return [...warnings.value.consumptionPredictions].sort((a, b) => {
    if (a.daysUntilStockout === null && b.daysUntilStockout === null) return 0;
    if (a.daysUntilStockout === null) return 1;
    if (b.daysUntilStockout === null) return -1;
    return a.daysUntilStockout - b.daysUntilStockout;
  });
});

onMounted(loadWarnings);
</script>

<template>
  <div class="warnings-page">
    <div v-if="errorMessage" class="error">{{ errorMessage }}</div>

    <div class="kpi-grid">
      <div class="kpi-card kpi-total">
        <div class="kpi-icon">📦</div>
        <div class="kpi-content">
          <div class="kpi-value">{{ warnings.summary.totalFeeds }}</div>
          <div class="kpi-label">饲料总数</div>
        </div>
      </div>

      <div class="kpi-card kpi-warning" :class="{ 'kpi-highlight': warnings.summary.lowStockCount > 0 }">
        <div class="kpi-icon">⚠️</div>
        <div class="kpi-content">
          <div class="kpi-value">{{ warnings.summary.lowStockCount }}</div>
          <div class="kpi-label">低库存预警</div>
        </div>
      </div>

      <div class="kpi-card kpi-danger" :class="{ 'kpi-highlight': warnings.summary.urgentCount > 0 }">
        <div class="kpi-icon">🔥</div>
        <div class="kpi-content">
          <div class="kpi-value">{{ warnings.summary.urgentCount }}</div>
          <div class="kpi-label">紧急缺货</div>
        </div>
      </div>
    </div>

    <div v-if="warnings.urgentPredictions.length > 0" class="urgent-alert">
      <div class="alert-header">
        <span class="alert-icon">🔥</span>
        <span class="alert-title">紧急缺货预警</span>
      </div>
      <div class="alert-content">
        以下饲料预计将在 <strong>7 天内</strong> 耗尽，请及时补货！
      </div>
      <div class="alert-list">
        <div v-for="item in warnings.urgentPredictions" :key="item.feedId" class="alert-item">
          <span class="alert-feed">{{ item.feedName }}</span>
          <span class="alert-detail">
            当前库存: {{ item.currentStock }}kg | 预计可用: {{ item.daysUntilStockout }}天
            <span v-if="item.stockoutDate"> ({{ formatDate(item.stockoutDate) }})</span>
          </span>
        </div>
      </div>
    </div>

    <div class="card">
      <h2 class="section-title">低库存预警列表</h2>
      <div v-if="loading" class="loading">数据加载中...</div>

      <table v-if="!loading && warnings.lowStockFeeds.length > 0" class="data-table">
        <thead>
          <tr>
            <th>编号</th>
            <th>名称</th>
            <th>类型</th>
            <th>当前库存 (kg)</th>
            <th>安全库存 (kg)</th>
            <th>缺口 (kg)</th>
            <th>单价 (元/kg)</th>
            <th>供应商</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="feed in warnings.lowStockFeeds" :key="feed.id" class="row-warning">
            <td class="font-mono">{{ feed.id }}</td>
            <td class="font-semibold">{{ feed.name }}</td>
            <td>{{ feed.type }}</td>
            <td class="text-warning">{{ feed.stockKg }}</td>
            <td>{{ feed.safetyStockKg }}</td>
            <td class="text-danger">
              {{ (feed.safetyStockKg - feed.stockKg).toFixed(1) }}
            </td>
            <td>¥{{ feed.unitPrice }}</td>
            <td>{{ feed.supplier }}</td>
          </tr>
        </tbody>
      </table>

      <div v-else-if="!loading" class="empty-state">
        <div class="empty-icon">✅</div>
        <div class="empty-text">所有饲料库存正常</div>
      </div>
    </div>

    <div class="card">
      <h2 class="section-title">缺货预测分析</h2>
      <p class="section-desc">根据近 7/30 天的消耗情况，预测库存耗尽时间</p>

      <div v-if="loading" class="loading">数据加载中...</div>

      <table v-if="!loading && sortedPredictions.length > 0" class="data-table">
        <thead>
          <tr>
            <th>编号</th>
            <th>名称</th>
            <th>当前库存 (kg)</th>
            <th>近7天消耗 (kg)</th>
            <th>近30天消耗 (kg)</th>
            <th>日均消耗 (kg)</th>
            <th>预计可用天数</th>
            <th>预计缺货日期</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="pred in sortedPredictions"
            :key="pred.feedId"
            :class="getUrgencyClass(pred)"
          >
            <td class="font-mono">{{ pred.feedId }}</td>
            <td class="font-semibold">{{ pred.feedName }}</td>
            <td>{{ pred.currentStock }}</td>
            <td>{{ pred.sevenDayConsumption }}</td>
            <td>{{ pred.thirtyDayConsumption }}</td>
            <td>{{ pred.avgDailyConsumption }}</td>
            <td :class="{ 'text-danger': pred.isUrgent, 'text-warning': pred.isLowStock && !pred.isUrgent }">
              {{ getDaysLabel(pred.daysUntilStockout) }}
            </td>
            <td>{{ formatDate(pred.stockoutDate) }}</td>
            <td>
              <span :class="['status-badge', getUrgencyClass(pred)]">
                <span v-if="pred.isUrgent">紧急</span>
                <span v-else-if="pred.isLowStock">预警</span>
                <span v-else>正常</span>
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="card">
      <h2 class="section-title">消耗统计说明</h2>
      <div class="help-content">
        <div class="help-item">
          <div class="help-icon">📊</div>
          <div>
            <strong>近 7 天消耗</strong>：统计过去 7 天内该饲料的出库总量
          </div>
        </div>
        <div class="help-item">
          <div class="help-icon">📈</div>
          <div>
            <strong>近 30 天消耗</strong>：统计过去 30 天内该饲料的出库总量
          </div>
        </div>
        <div class="help-item">
          <div class="help-icon">⏰</div>
          <div>
            <strong>日均消耗</strong>：优先使用 30 天平均值，无数据时使用 7 天平均值
          </div>
        </div>
        <div class="help-item">
          <div class="help-icon">📅</div>
          <div>
            <strong>预计缺货日期</strong>：当前库存 ÷ 日均消耗，计算预计耗尽时间
          </div>
        </div>
        <div class="help-item">
          <div class="help-icon">⚠️</div>
          <div>
            <strong>状态说明</strong>：紧急（≤7天）、预警（≤安全库存）、正常
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.warnings-page {
  padding: 0;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 20px;
  margin-bottom: 24px;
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
  transition: all 0.2s;
}

.kpi-total {
  border-left-color: #3b82f6;
}

.kpi-warning {
  border-left-color: #f59e0b;
}

.kpi-danger {
  border-left-color: #ef4444;
}

.kpi-highlight {
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%, 100% {
    box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4);
  }
  50% {
    box-shadow: 0 0 0 10px rgba(239, 68, 68, 0);
  }
}

.kpi-icon {
  font-size: 36px;
  flex-shrink: 0;
}

.kpi-content {
  flex: 1;
}

.kpi-value {
  font-size: 32px;
  font-weight: 700;
  color: #1f2937;
  line-height: 1.2;
}

.kpi-label {
  font-size: 14px;
  color: #6b7280;
  margin-top: 4px;
}

.urgent-alert {
  background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%);
  border: 1px solid #fecaca;
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 24px;
}

.alert-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.alert-icon {
  font-size: 24px;
}

.alert-title {
  font-size: 18px;
  font-weight: 600;
  color: #991b1b;
}

.alert-content {
  font-size: 14px;
  color: #7f1d1d;
  margin-bottom: 16px;
}

.alert-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.alert-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 14px;
  background: white;
  border-radius: 8px;
  font-size: 14px;
}

.alert-feed {
  font-weight: 600;
  color: #991b1b;
}

.alert-detail {
  color: #7f1d1d;
}

.card {
  background: white;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  margin-bottom: 24px;
}

.section-title {
  font-size: 18px;
  font-weight: 600;
  margin: 0 0 8px 0;
  color: #1f2937;
}

.section-desc {
  font-size: 13px;
  color: #6b7280;
  margin: 0 0 20px 0;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.data-table th {
  background: #f9fafb;
  padding: 12px 8px;
  text-align: left;
  font-weight: 600;
  color: #374151;
  border-bottom: 2px solid #e5e7eb;
}

.data-table td {
  padding: 12px 8px;
  border-bottom: 1px solid #f3f4f6;
}

.data-table tr:hover {
  background: #f9fafb;
}

.font-mono {
  font-family: monospace;
}

.font-semibold {
  font-weight: 600;
}

.text-warning {
  color: #d97706;
  font-weight: 600;
}

.text-danger {
  color: #dc2626;
  font-weight: 600;
}

.row-warning {
  background: #fef2f2;
}

.row-warning:hover {
  background: #fee2e2 !important;
}

.urgent {
  background: #fef2f2;
}

.urgent:hover {
  background: #fee2e2 !important;
}

.warning {
  background: #fffbeb;
}

.warning:hover {
  background: #fef3c7 !important;
}

.normal {
  background: white;
}

.status-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
}

.status-badge.urgent {
  background: #fee2e2;
  color: #991b1b;
}

.status-badge.warning {
  background: #fef3c7;
  color: #92400e;
}

.status-badge.normal {
  background: #d1fae5;
  color: #065f46;
}

.empty-state {
  text-align: center;
  padding: 40px;
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 12px;
}

.empty-text {
  font-size: 16px;
  color: #6b7280;
}

.help-content {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 16px;
}

.help-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  background: #f9fafb;
  border-radius: 8px;
  font-size: 14px;
  color: #4b5563;
}

.help-icon {
  font-size: 20px;
  flex-shrink: 0;
}

.error {
  color: #dc2626;
  padding: 12px 16px;
  background: #fef2f2;
  border-radius: 8px;
  margin-bottom: 16px;
  font-size: 14px;
}

.loading {
  color: #6b7280;
  padding: 40px;
  text-align: center;
}
</style>
