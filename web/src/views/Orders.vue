<script setup>
import { ref, computed, onMounted } from "vue";
import { useRouter } from "vue-router";

const router = useRouter();
const API_BASE = "http://localhost:3001/api";

const loading = ref(false);
const errorMessage = ref("");
const orders = ref([]);
const allFeeds = ref([]);
const pagination = ref({ page: 1, pageSize: 10, total: 0, totalPages: 0 });

const typeFilter = ref("all");
const statusFilter = ref("all");

const showCreateModal = ref(false);
const createForm = ref({
  type: "in",
  items: [{ feedId: "", quantity: 0, remark: "" }],
  operator: "",
  remark: ""
});

const typeOptions = [
  { value: "all", label: "全部类型" },
  { value: "in", label: "入库单" },
  { value: "out", label: "出库单" }
];

const statusOptions = [
  { value: "all", label: "全部状态" },
  { value: "draft", label: "草稿" },
  { value: "submitted", label: "已提交" }
];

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

function getTypeClass(type) {
  return type === "in" ? "type-in" : "type-out";
}

function getStatusClass(status) {
  return status === "draft" ? "status-draft" : "status-submitted";
}

function getTotalQuantity(order) {
  return order.items.reduce((sum, item) => sum + item.quantity, 0);
}

function getTotalAmount(order) {
  return order.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0).toFixed(2);
}

async function loadOrders() {
  loading.value = true;
  errorMessage.value = "";
  try {
    const params = new URLSearchParams();
    if (typeFilter.value !== "all") params.append("type", typeFilter.value);
    if (statusFilter.value !== "all") params.append("status", statusFilter.value);
    params.append("page", pagination.value.page);
    params.append("pageSize", pagination.value.pageSize);

    const res = await fetch(`${API_BASE}/orders?${params.toString()}`);
    if (!res.ok) throw new Error("加载失败");
    const data = await res.json();
    orders.value = data.data;
    pagination.value = data.pagination;
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    loading.value = false;
  }
}

async function loadAllFeeds() {
  try {
    const res = await fetch(`${API_BASE}/feeds/all`);
    if (res.ok) {
      allFeeds.value = await res.json();
    }
  } catch (error) {
    console.error("加载饲料失败:", error);
  }
}

async function createOrder() {
  errorMessage.value = "";
  try {
    const validItems = createForm.value.items.filter((item) => item.feedId && item.quantity > 0);
    if (validItems.length === 0) {
      throw new Error("请至少添加一条有效明细");
    }

    const res = await fetch(`${API_BASE}/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...createForm.value,
        items: validItems
      })
    });
    if (!res.ok) {
      const body = await res.json();
      throw new Error(body.message || "创建失败");
    }
    showCreateModal.value = false;
    resetCreateForm();
    await loadOrders();
  } catch (error) {
    errorMessage.value = error.message;
  }
}

async function submitOrder(order) {
  if (!confirm(`确定要提交此${getTypeLabel(order.type)}吗？提交后将更新库存，且不可撤销。`)) {
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/orders/${order.id}/submit`, {
      method: "POST"
    });
    if (!res.ok) {
      const body = await res.json();
      throw new Error(body.message || "提交失败");
    }
    await loadOrders();
  } catch (error) {
    errorMessage.value = error.message;
  }
}

async function deleteOrder(order) {
  if (!confirm("确定要删除此单据吗？")) return;

  try {
    const res = await fetch(`${API_BASE}/orders/${order.id}`, {
      method: "DELETE"
    });
    if (!res.ok) {
      const body = await res.json();
      throw new Error(body.message || "删除失败");
    }
    await loadOrders();
  } catch (error) {
    errorMessage.value = error.message;
  }
}

function resetCreateForm() {
  createForm.value = {
    type: "in",
    items: [{ feedId: "", quantity: 0, remark: "" }],
    operator: "",
    remark: ""
  };
}

function addItem() {
  createForm.value.items.push({ feedId: "", quantity: 0, remark: "" });
}

function removeItem(index) {
  if (createForm.value.items.length > 1) {
    createForm.value.items.splice(index, 1);
  }
}

function viewOrder(order) {
  router.push(`/orders/${order.id}`);
}

const totalPagesArray = computed(() => {
  const pages = [];
  for (let i = 1; i <= pagination.value.totalPages; i++) {
    pages.push(i);
  }
  return pages;
});

function goToPage(page) {
  if (page < 1 || page > pagination.value.totalPages) return;
  pagination.value.page = page;
  loadOrders();
}

onMounted(() => {
  loadOrders();
  loadAllFeeds();
});
</script>

<template>
  <div class="orders-page">
    <div v-if="errorMessage" class="error">{{ errorMessage }}</div>

    <div class="toolbar">
      <div class="toolbar-left">
        <select v-model="typeFilter" class="filter-select" @change="pagination.page = 1; loadOrders()">
          <option v-for="opt in typeOptions" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
        <select v-model="statusFilter" class="filter-select" @change="pagination.page = 1; loadOrders()">
          <option v-for="opt in statusOptions" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
      </div>
      <button class="btn-primary" @click="showCreateModal = true">
        + 新建单据
      </button>
    </div>

    <div class="card">
      <div v-if="loading" class="loading">数据加载中...</div>

      <table v-if="!loading" class="data-table">
        <thead>
          <tr>
            <th>单据编号</th>
            <th>类型</th>
            <th>明细数量</th>
            <th>总数量</th>
            <th>总金额</th>
            <th>操作人</th>
            <th>状态</th>
            <th>创建时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="order in orders" :key="order.id">
            <td class="font-mono cursor-pointer" @click="viewOrder(order)">
              {{ order.id }}
            </td>
            <td>
              <span :class="['type-badge', getTypeClass(order.type)]">
                {{ getTypeLabel(order.type) }}
              </span>
            </td>
            <td>{{ order.items.length }} 项</td>
            <td>{{ getTotalQuantity(order) }} kg</td>
            <td>¥{{ getTotalAmount(order) }}</td>
            <td>{{ order.operator || "-" }}</td>
            <td>
              <span :class="['status-badge', getStatusClass(order.status)]">
                {{ getStatusLabel(order.status) }}
              </span>
            </td>
            <td>{{ formatDateShort(order.createdAt) }}</td>
            <td>
              <div class="action-buttons">
                <button class="btn-text" @click="viewOrder(order)">详情</button>
                <button
                  v-if="order.status === 'draft'"
                  class="btn-text btn-success"
                  @click="submitOrder(order)"
                >
                  提交
                </button>
                <button
                  v-if="order.status === 'draft'"
                  class="btn-text btn-danger"
                  @click="deleteOrder(order)"
                >
                  删除
                </button>
              </div>
            </td>
          </tr>
          <tr v-if="orders.length === 0">
            <td colspan="9" class="text-center text-gray">暂无单据</td>
          </tr>
        </tbody>
      </table>

      <div v-if="pagination.totalPages > 1" class="pagination">
        <button
          class="page-btn"
          :disabled="pagination.page === 1"
          @click="goToPage(pagination.page - 1)"
        >
          上一页
        </button>
        <button
          v-for="page in totalPagesArray"
          :key="page"
          class="page-btn"
          :class="{ active: page === pagination.page }"
          @click="goToPage(page)"
        >
          {{ page }}
        </button>
        <button
          class="page-btn"
          :disabled="pagination.page === pagination.totalPages"
          @click="goToPage(pagination.page + 1)"
        >
          下一页
        </button>
        <span class="page-info">
          共 {{ pagination.total }} 条
        </span>
      </div>
    </div>

    <div v-if="showCreateModal" class="modal-overlay" @click.self="showCreateModal = false">
      <div class="modal modal-lg">
        <div class="modal-header">
          <h3>新建单据</h3>
          <button class="modal-close" @click="showCreateModal = false">×</button>
        </div>
        <div class="modal-body">
          <form class="form" @submit.prevent="createOrder">
            <div class="form-row">
              <div class="form-group">
                <label>单据类型</label>
                <select v-model="createForm.type">
                  <option value="in">入库单</option>
                  <option value="out">出库单</option>
                </select>
              </div>
              <div class="form-group">
                <label>操作人</label>
                <input v-model="createForm.operator" placeholder="请输入操作人姓名" />
              </div>
            </div>

            <div class="form-group">
              <label>单据明细</label>
              <div class="items-table">
                <div class="items-header">
                  <span class="col-feed">饲料</span>
                  <span class="col-quantity">数量 (kg)</span>
                  <span class="col-remark">备注</span>
                  <span class="col-action">操作</span>
                </div>
                <div
                  v-for="(item, index) in createForm.items"
                  :key="index"
                  class="items-row"
                >
                  <select v-model="item.feedId" class="col-feed">
                    <option value="">请选择饲料</option>
                    <option v-for="feed in allFeeds" :key="feed.id" :value="feed.id">
                      {{ feed.id }} - {{ feed.name }} (库存: {{ feed.stockKg }}kg)
                    </option>
                  </select>
                  <input
                    v-model.number="item.quantity"
                    type="number"
                    min="0.1"
                    step="0.1"
                    class="col-quantity"
                    placeholder="数量"
                  />
                  <input v-model="item.remark" class="col-remark" placeholder="可选" />
                  <button
                    type="button"
                    class="btn-remove"
                    @click="removeItem(index)"
                    :disabled="createForm.items.length === 1"
                  >
                    删除
                  </button>
                </div>
              </div>
              <button type="button" class="btn-add-row" @click="addItem">
                + 添加一行
              </button>
            </div>

            <div class="form-group">
              <label>备注</label>
              <input v-model="createForm.remark" placeholder="单据备注（可选）" />
            </div>

            <div class="modal-actions">
              <button type="button" class="btn-secondary" @click="showCreateModal = false">
                取消
              </button>
              <button type="submit" class="btn-primary">
                创建单据
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.orders-page {
  padding: 0;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  gap: 16px;
  flex-wrap: wrap;
}

.toolbar-left {
  display: flex;
  gap: 12px;
  align-items: center;
}

.filter-select {
  padding: 10px 16px;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-size: 14px;
  background: white;
  cursor: pointer;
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

.card {
  background: white;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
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

.cursor-pointer {
  cursor: pointer;
  color: #3b82f6;
}

.cursor-pointer:hover {
  text-decoration: underline;
}

.text-center {
  text-align: center;
}

.text-gray {
  color: #9ca3af;
}

.type-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
}

.type-in {
  background: #d1fae5;
  color: #065f46;
}

.type-out {
  background: #fce7f3;
  color: #9d174d;
}

.status-badge {
  display: inline-block;
  padding: 4px 10px;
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

.action-buttons {
  display: flex;
  gap: 8px;
}

.btn-text {
  background: none;
  border: none;
  padding: 4px 8px;
  font-size: 13px;
  cursor: pointer;
  color: #3b82f6;
}

.btn-text:hover {
  text-decoration: underline;
}

.btn-success {
  color: #059669;
}

.btn-danger {
  color: #dc2626;
}

.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #f3f4f6;
}

.page-btn {
  padding: 8px 14px;
  border: 1px solid #d1d5db;
  background: white;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s;
}

.page-btn:hover:not(:disabled) {
  background: #f3f4f6;
  border-color: #3b82f6;
}

.page-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.page-btn.active {
  background: #3b82f6;
  color: white;
  border-color: #3b82f6;
}

.page-info {
  margin-left: 16px;
  font-size: 13px;
  color: #6b7280;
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

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 20px;
}

.modal {
  background: white;
  border-radius: 12px;
  width: 100%;
  max-width: 560px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.15);
}

.modal-lg {
  max-width: 720px;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  border-bottom: 1px solid #f3f4f6;
}

.modal-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.modal-close {
  background: none;
  border: none;
  font-size: 24px;
  color: #9ca3af;
  cursor: pointer;
  line-height: 1;
}

.modal-close:hover {
  color: #374151;
}

.modal-body {
  padding: 24px;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group label {
  font-size: 13px;
  font-weight: 500;
  color: #374151;
}

.form-group input,
.form-group select {
  padding: 10px 12px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 14px;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.form-group input:focus,
.form-group select:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.items-table {
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  overflow: hidden;
}

.items-header {
  display: grid;
  grid-template-columns: 2fr 1fr 1.5fr 80px;
  gap: 8px;
  padding: 10px 12px;
  background: #f9fafb;
  font-size: 12px;
  font-weight: 600;
  color: #6b7280;
}

.items-row {
  display: grid;
  grid-template-columns: 2fr 1fr 1.5fr 80px;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid #f3f4f6;
  align-items: center;
}

.items-row input,
.items-row select {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid #d1d5db;
  border-radius: 4px;
  font-size: 13px;
}

.btn-remove {
  background: #fef2f2;
  color: #dc2626;
  border: 1px solid #fecaca;
  padding: 6px 8px;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
}

.btn-remove:hover:not(:disabled) {
  background: #fee2e2;
}

.btn-remove:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.btn-add-row {
  background: none;
  border: 1px dashed #d1d5db;
  color: #6b7280;
  padding: 10px;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
  margin-top: 8px;
  width: 100%;
}

.btn-add-row:hover {
  border-color: #3b82f6;
  color: #3b82f6;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 8px;
  padding-top: 16px;
  border-top: 1px solid #f3f4f6;
}
</style>
