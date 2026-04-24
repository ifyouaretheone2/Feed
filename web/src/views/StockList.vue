<script setup>
import { ref, computed, onMounted, watch } from "vue";

const API_BASE = "http://localhost:3001/api";

const loading = ref(false);
const errorMessage = ref("");
const feeds = ref([]);
const allFeeds = ref([]);
const pagination = ref({ page: 1, pageSize: 10, total: 0, totalPages: 0 });

const searchQuery = ref("");
const stockStatusFilter = ref("all");
const sortBy = ref("id");
const sortOrder = ref("asc");

const showCreateModal = ref(false);
const createForm = ref({
  id: "",
  name: "",
  type: "配合料",
  stockKg: 0,
  safetyStockKg: 0,
  unitPrice: 0,
  supplier: ""
});

const showAdjustModal = ref(false);
const adjustForm = ref({
  feedId: "",
  feedName: "",
  currentStock: 0,
  deltaKg: 0,
  reason: "库存盘点"
});

const sortableColumns = [
  { key: "id", label: "编号" },
  { key: "name", label: "名称" },
  { key: "stockKg", label: "库存" },
  { key: "safetyStockKg", label: "安全库存" },
  { key: "unitPrice", label: "单价" }
];

const statusOptions = [
  { value: "all", label: "全部状态" },
  { value: "normal", label: "库存正常" },
  { value: "warning", label: "库存预警" }
];

function stockStatus(feed) {
  return feed.stockKg <= feed.safetyStockKg ? "库存预警" : "库存正常";
}

function isWarning(feed) {
  return feed.stockKg <= feed.safetyStockKg;
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleString("zh-CN");
}

async function loadFeeds() {
  loading.value = true;
  errorMessage.value = "";
  try {
    const params = new URLSearchParams();
    if (searchQuery.value) params.append("search", searchQuery.value);
    if (stockStatusFilter.value !== "all") params.append("stockStatus", stockStatusFilter.value);
    params.append("sortBy", sortBy.value);
    params.append("sortOrder", sortOrder.value);
    params.append("page", pagination.value.page);
    params.append("pageSize", pagination.value.pageSize);

    const res = await fetch(`${API_BASE}/feeds?${params.toString()}`);
    if (!res.ok) throw new Error("加载失败");
    const data = await res.json();
    feeds.value = data.data;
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
    console.error("加载全部饲料失败:", error);
  }
}

async function createFeed() {
  errorMessage.value = "";
  try {
    const res = await fetch(`${API_BASE}/feeds`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(createForm.value)
    });
    if (!res.ok) {
      const body = await res.json();
      throw new Error(body.message || "新增失败");
    }
    showCreateModal.value = false;
    resetCreateForm();
    await loadFeeds();
    await loadAllFeeds();
  } catch (error) {
    errorMessage.value = error.message;
  }
}

async function adjustStock() {
  errorMessage.value = "";
  try {
    const res = await fetch(`${API_BASE}/feeds/${adjustForm.value.feedId}/stock`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deltaKg: Number(adjustForm.value.deltaKg),
        reason: adjustForm.value.reason
      })
    });
    if (!res.ok) {
      const body = await res.json();
      throw new Error(body.message || "库存调整失败");
    }
    showAdjustModal.value = false;
    resetAdjustForm();
    await loadFeeds();
  } catch (error) {
    errorMessage.value = error.message;
  }
}

function resetCreateForm() {
  createForm.value = {
    id: "",
    name: "",
    type: "配合料",
    stockKg: 0,
    safetyStockKg: 0,
    unitPrice: 0,
    supplier: ""
  };
}

function resetAdjustForm() {
  adjustForm.value = {
    feedId: "",
    feedName: "",
    currentStock: 0,
    deltaKg: 0,
    reason: "库存盘点"
  };
}

function openAdjustModal(feed) {
  adjustForm.value = {
    feedId: feed.id,
    feedName: feed.name,
    currentStock: feed.stockKg,
    deltaKg: 0,
    reason: "库存盘点"
  };
  showAdjustModal.value = true;
}

function toggleSort(column) {
  if (sortBy.value === column) {
    sortOrder.value = sortOrder.value === "asc" ? "desc" : "asc";
  } else {
    sortBy.value = column;
    sortOrder.value = "asc";
  }
  pagination.value.page = 1;
}

function getSortIcon(column) {
  if (sortBy.value !== column) return "↕";
  return sortOrder.value === "asc" ? "↑" : "↓";
}

function goToPage(page) {
  if (page < 1 || page > pagination.value.totalPages) return;
  pagination.value.page = page;
}

const totalPagesArray = computed(() => {
  const pages = [];
  for (let i = 1; i <= pagination.value.totalPages; i++) {
    pages.push(i);
  }
  return pages;
});

watch([searchQuery, stockStatusFilter, sortBy, sortOrder, () => pagination.value.page], () => {
  loadFeeds();
});

onMounted(() => {
  loadFeeds();
  loadAllFeeds();
});
</script>

<template>
  <div class="stock-list">
    <div v-if="errorMessage" class="error">{{ errorMessage }}</div>

    <div class="toolbar">
      <div class="toolbar-left">
        <input
          v-model="searchQuery"
          type="text"
          placeholder="搜索饲料名称或编号..."
          class="search-input"
        />
        <select v-model="stockStatusFilter" class="filter-select">
          <option v-for="opt in statusOptions" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>
      </div>
      <button class="btn-primary" @click="showCreateModal = true">
        + 新增饲料
      </button>
    </div>

    <div class="card">
      <div v-if="loading" class="loading">数据加载中...</div>

      <table v-if="!loading" class="data-table">
        <thead>
          <tr>
            <th
              v-for="col in sortableColumns"
              :key="col.key"
              class="sortable"
              @click="toggleSort(col.key)"
            >
              {{ col.label }}
              <span class="sort-icon">{{ getSortIcon(col.key) }}</span>
            </th>
            <th>供应商</th>
            <th>状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="feed in feeds" :key="feed.id" :class="{ 'row-warning': isWarning(feed) }">
            <td class="font-mono">{{ feed.id }}</td>
            <td class="font-semibold">{{ feed.name }}</td>
            <td>{{ feed.stockKg }} kg</td>
            <td>{{ feed.safetyStockKg }} kg</td>
            <td>¥{{ feed.unitPrice }}</td>
            <td>{{ feed.supplier }}</td>
            <td>
              <span :class="['status-badge', isWarning(feed) ? 'badge-warning' : 'badge-success']">
                {{ stockStatus(feed) }}
              </span>
            </td>
            <td>
              <button class="btn-secondary btn-sm" @click="openAdjustModal(feed)">
                调整库存
              </button>
            </td>
          </tr>
          <tr v-if="feeds.length === 0">
            <td colspan="8" class="text-center text-gray">暂无数据</td>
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
          共 {{ pagination.total }} 条，第 {{ pagination.page }} / {{ pagination.totalPages }} 页
        </span>
      </div>
    </div>

    <div v-if="showCreateModal" class="modal-overlay" @click.self="showCreateModal = false">
      <div class="modal">
        <div class="modal-header">
          <h3>新增饲料</h3>
          <button class="modal-close" @click="showCreateModal = false">×</button>
        </div>
        <div class="modal-body">
          <form class="form" @submit.prevent="createFeed">
            <div class="form-row">
              <div class="form-group">
                <label>编号 *</label>
                <input v-model="createForm.id" placeholder="如 F003" required />
              </div>
              <div class="form-group">
                <label>名称 *</label>
                <input v-model="createForm.name" placeholder="饲料名称" required />
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>类型</label>
                <input v-model="createForm.type" placeholder="如 配合料、预混料" />
              </div>
              <div class="form-group">
                <label>供应商</label>
                <input v-model="createForm.supplier" placeholder="供应商名称" />
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>当前库存 (kg)</label>
                <input v-model.number="createForm.stockKg" type="number" min="0" step="0.1" />
              </div>
              <div class="form-group">
                <label>安全库存 (kg)</label>
                <input v-model.number="createForm.safetyStockKg" type="number" min="0" step="0.1" />
              </div>
              <div class="form-group">
                <label>单价 (元/kg)</label>
                <input v-model.number="createForm.unitPrice" type="number" min="0" step="0.01" />
              </div>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn-secondary" @click="showCreateModal = false">
                取消
              </button>
              <button type="submit" class="btn-primary">
                保存
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>

    <div v-if="showAdjustModal" class="modal-overlay" @click.self="showAdjustModal = false">
      <div class="modal">
        <div class="modal-header">
          <h3>调整库存</h3>
          <button class="modal-close" @click="showAdjustModal = false">×</button>
        </div>
        <div class="modal-body">
          <form class="form" @submit.prevent="adjustStock">
            <div class="form-group">
              <label>饲料</label>
              <div class="form-value">{{ adjustForm.feedId }} - {{ adjustForm.feedName }}</div>
            </div>
            <div class="form-group">
              <label>当前库存</label>
              <div class="form-value">{{ adjustForm.currentStock }} kg</div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>调整数量 (kg) *</label>
                <input
                  v-model.number="adjustForm.deltaKg"
                  type="number"
                  step="0.1"
                  placeholder="正数入库，负数出库"
                  required
                />
                <div class="form-hint">
                  调整后库存：{{ adjustForm.currentStock + adjustForm.deltaKg }} kg
                </div>
              </div>
            </div>
            <div class="form-group">
              <label>调整原因</label>
              <input v-model="adjustForm.reason" placeholder="如 采购入库、生产领用" />
            </div>
            <div class="modal-actions">
              <button type="button" class="btn-secondary" @click="showAdjustModal = false">
                取消
              </button>
              <button type="submit" class="btn-primary">
                确认调整
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stock-list {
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
  flex-wrap: wrap;
}

.search-input {
  padding: 10px 16px;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-size: 14px;
  width: 280px;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.search-input:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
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
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.2s;
}

.btn-secondary:hover {
  background: #e5e7eb;
}

.btn-sm {
  padding: 6px 12px;
  font-size: 12px;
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

.sortable {
  cursor: pointer;
  user-select: none;
}

.sortable:hover {
  background: #f3f4f6 !important;
}

.sort-icon {
  margin-left: 4px;
  color: #9ca3af;
  font-size: 12px;
}

.row-warning {
  background: #fef2f2;
}

.row-warning:hover {
  background: #fee2e2 !important;
}

.font-mono {
  font-family: monospace;
}

.font-semibold {
  font-weight: 600;
}

.text-center {
  text-align: center;
}

.text-gray {
  color: #9ca3af;
}

.status-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 500;
}

.badge-success {
  background: #d1fae5;
  color: #065f46;
}

.badge-warning {
  background: #fee2e2;
  color: #991b1b;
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
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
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

.form-value {
  padding: 10px 12px;
  background: #f9fafb;
  border-radius: 6px;
  font-size: 14px;
  color: #374151;
}

.form-hint {
  font-size: 12px;
  color: #6b7280;
  margin-top: 4px;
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
