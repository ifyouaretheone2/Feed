<script setup>
import { ref, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";

const route = useRoute();
const router = useRouter();
const API_BASE = "http://localhost:3001/api";

const loading = ref(false);
const errorMessage = ref("");
const order = ref(null);

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleString("zh-CN");
}

function formatDateShort(dateStr) {
  return new Date(dateStr).toLocaleDateString("zh-CN");
}

function getTypeLabel(type) {
  return type === "in" ? "入库单" : "出库单";
}

function getStatusLabel(status) {
  return status === "draft" ? "草稿" : "已提交";
}

function getTotalQuantity() {
  if (!order.value) return 0;
  return order.value.items.reduce((sum, item) => sum + item.quantity, 0);
}

function getTotalAmount() {
  if (!order.value) return "0.00";
  return order.value.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0).toFixed(2);
}

async function loadOrder() {
  loading.value = true;
  errorMessage.value = "";
  try {
    const res = await fetch(`${API_BASE}/orders/${route.params.id}`);
    if (!res.ok) throw new Error("加载失败");
    order.value = await res.json();
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    loading.value = false;
  }
}

async function submitOrder() {
  if (!order.value) return;
  if (!confirm(`确定要提交此${getTypeLabel(order.value.type)}吗？提交后将更新库存，且不可撤销。`)) {
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/orders/${order.value.id}/submit`, {
      method: "POST"
    });
    if (!res.ok) {
      const body = await res.json();
      throw new Error(body.message || "提交失败");
    }
    await loadOrder();
  } catch (error) {
    errorMessage.value = error.message;
  }
}

function printOrder() {
  window.print();
}

function goBack() {
  router.push("/orders");
}

onMounted(loadOrder);
</script>

<template>
  <div class="order-detail">
    <div v-if="errorMessage" class="error">{{ errorMessage }}</div>

    <div v-if="loading" class="loading">数据加载中...</div>

    <div v-if="order && !loading" class="detail-content">
      <div class="action-bar">
        <button class="btn-secondary" @click="goBack">
          ← 返回列表
        </button>
        <div class="action-right">
          <button
            v-if="order.status === 'draft'"
            class="btn-primary"
            @click="submitOrder"
          >
            提交单据
          </button>
          <button class="btn-secondary" @click="printOrder">
            🖨️ 打印
          </button>
        </div>
      </div>

      <div class="print-area">
        <div class="order-header">
          <h1 class="order-title">{{ getTypeLabel(order.type) }}</h1>
          <div class="order-meta">
            <div class="meta-row">
              <span class="meta-label">单据编号：</span>
              <span class="meta-value font-mono">{{ order.id }}</span>
            </div>
            <div class="meta-row">
              <span class="meta-label">状态：</span>
              <span :class="['status-badge', order.status === 'draft' ? 'status-draft' : 'status-submitted']">
                {{ getStatusLabel(order.status) }}
              </span>
            </div>
          </div>
        </div>

        <div class="order-info">
          <div class="info-grid">
            <div class="info-item">
              <span class="info-label">操作人</span>
              <span class="info-value">{{ order.operator || "-" }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">创建时间</span>
              <span class="info-value">{{ formatDate(order.createdAt) }}</span>
            </div>
            <div class="info-item" v-if="order.submittedAt">
              <span class="info-label">提交时间</span>
              <span class="info-value">{{ formatDate(order.submittedAt) }}</span>
            </div>
            <div class="info-item" v-if="order.remark">
              <span class="info-label">备注</span>
              <span class="info-value">{{ order.remark }}</span>
            </div>
          </div>
        </div>

        <div class="order-items">
          <h3 class="section-title">明细</h3>
          <table class="items-table">
            <thead>
              <tr>
                <th class="col-no">序号</th>
                <th class="col-id">编号</th>
                <th class="col-name">名称</th>
                <th class="col-quantity">数量 (kg)</th>
                <th class="col-price">单价 (元/kg)</th>
                <th class="col-amount">金额 (元)</th>
                <th class="col-remark">备注</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, index) in order.items" :key="index">
                <td class="col-no">{{ index + 1 }}</td>
                <td class="col-id font-mono">{{ item.feedId }}</td>
                <td class="col-name">{{ item.feedName }}</td>
                <td class="col-quantity">{{ item.quantity }}</td>
                <td class="col-price">{{ item.unitPrice }}</td>
                <td class="col-amount">{{ (item.quantity * item.unitPrice).toFixed(2) }}</td>
                <td class="col-remark">{{ item.remark || "-" }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3" class="total-label">合计</td>
                <td class="total-value">{{ getTotalQuantity() }} kg</td>
                <td class="total-label">-</td>
                <td class="total-value amount">¥{{ getTotalAmount() }}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div class="order-footer">
          <div class="signatures">
            <div class="signature-item">
              <span class="signature-label">制单人：</span>
              <span class="signature-line"></span>
            </div>
            <div class="signature-item">
              <span class="signature-label">审核人：</span>
              <span class="signature-line"></span>
            </div>
            <div class="signature-item">
              <span class="signature-label">签收人：</span>
              <span class="signature-line"></span>
            </div>
          </div>
          <div class="print-info">
            打印时间：{{ new Date().toLocaleString('zh-CN') }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.order-detail {
  padding: 0;
}

.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.action-right {
  display: flex;
  gap: 12px;
}

.btn-primary {
  background: #3b82f6;
  color: white;
  border: none;
  padding: 10px 20px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s;
}

.btn-primary:hover {
  background: #2563eb;
}

.btn-secondary {
  background: #f3f4f6;
  color: #374151;
  border: 1px solid #d1d5db;
  padding: 10px 20px;
  border-radius: 8px;
  font-size: 14px;
  cursor: pointer;
  transition: background 0.2s;
}

.btn-secondary:hover {
  background: #e5e7eb;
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

.print-area {
  background: white;
  border-radius: 12px;
  padding: 40px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.order-header {
  text-align: center;
  border-bottom: 2px solid #374151;
  padding-bottom: 20px;
  margin-bottom: 24px;
}

.order-title {
  font-size: 28px;
  font-weight: 700;
  margin: 0 0 16px 0;
  color: #1f2937;
}

.order-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.meta-row {
  display: flex;
  align-items: center;
  gap: 4px;
}

.meta-label {
  font-size: 14px;
  color: #6b7280;
}

.meta-value {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
}

.font-mono {
  font-family: monospace;
}

.status-badge {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
}

.status-draft {
  background: #fef3c7;
  color: #92400e;
}

.status-submitted {
  background: #dbeafe;
  color: #1e40af;
}

.order-info {
  background: #f9fafb;
  border-radius: 8px;
  padding: 20px;
  margin-bottom: 24px;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.info-label {
  font-size: 12px;
  color: #6b7280;
}

.info-value {
  font-size: 14px;
  font-weight: 500;
  color: #1f2937;
}

.order-items {
  margin-bottom: 24px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 16px 0;
  color: #1f2937;
}

.items-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.items-table th {
  background: #f3f4f6;
  padding: 12px 8px;
  text-align: left;
  font-weight: 600;
  color: #374151;
  border: 1px solid #d1d5db;
}

.items-table td {
  padding: 12px 8px;
  border: 1px solid #e5e7eb;
}

.items-table tfoot td {
  background: #f9fafb;
  font-weight: 600;
}

.col-no {
  width: 50px;
  text-align: center !important;
}

.col-id {
  width: 80px;
}

.col-name {
  width: auto;
}

.col-quantity {
  width: 100px;
  text-align: right !important;
}

.col-price {
  width: 100px;
  text-align: right !important;
}

.col-amount {
  width: 100px;
  text-align: right !important;
}

.col-remark {
  width: 120px;
}

.total-label {
  text-align: right !important;
  font-size: 14px;
}

.total-value {
  text-align: right !important;
  font-size: 14px;
}

.total-value.amount {
  color: #dc2626;
  font-size: 16px;
}

.order-footer {
  margin-top: 40px;
  padding-top: 24px;
  border-top: 1px dashed #d1d5db;
}

.signatures {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 20px;
}

.signature-item {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
}

.signature-label {
  font-size: 14px;
  color: #6b7280;
  white-space: nowrap;
}

.signature-line {
  flex: 1;
  border-bottom: 1px solid #d1d5db;
  min-width: 80px;
}

.print-info {
  text-align: right;
  font-size: 12px;
  color: #9ca3af;
}

@media print {
  .action-bar {
    display: none !important;
  }

  .print-area {
    box-shadow: none !important;
    padding: 20px !important;
  }

  .order-detail {
    padding: 0 !important;
  }

  @page {
    margin: 20mm;
  }
}
</style>
