<script setup>
import { computed, onMounted, reactive, ref } from "vue";

const API_BASE = "http://localhost:3001/api";
const loading = ref(false);
const feeds = ref([]);
const logs = ref([]);
const errorMessage = ref("");

const createForm = reactive({
  id: "",
  name: "",
  type: "配合料",
  stockKg: 0,
  safetyStockKg: 0,
  unitPrice: 0,
  supplier: ""
});

const stockForm = reactive({
  feedId: "",
  deltaKg: 0,
  reason: "库存盘点"
});

const warningCount = computed(
  () => feeds.value.filter((item) => item.stockKg <= item.safetyStockKg).length
);

async function loadData() {
  loading.value = true;
  errorMessage.value = "";
  try {
    const [feedRes, logRes] = await Promise.all([
      fetch(`${API_BASE}/feeds`),
      fetch(`${API_BASE}/logs`)
    ]);
    if (!feedRes.ok || !logRes.ok) {
      throw new Error("接口请求失败，请检查后端服务是否已启动");
    }
    feeds.value = await feedRes.json();
    logs.value = await logRes.json();
    if (!stockForm.feedId && feeds.value.length > 0) {
      stockForm.feedId = feeds.value[0].id;
    }
  } catch (error) {
    errorMessage.value = error.message || "加载失败";
  } finally {
    loading.value = false;
  }
}

async function createFeed() {
  errorMessage.value = "";
  try {
    const res = await fetch(`${API_BASE}/feeds`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(createForm)
    });
    if (!res.ok) {
      const body = await res.json();
      throw new Error(body.message || "新增失败");
    }
    createForm.id = "";
    createForm.name = "";
    createForm.supplier = "";
    createForm.stockKg = 0;
    createForm.safetyStockKg = 0;
    createForm.unitPrice = 0;
    await loadData();
  } catch (error) {
    errorMessage.value = error.message || "新增失败";
  }
}

async function adjustStock() {
  errorMessage.value = "";
  try {
    const res = await fetch(`${API_BASE}/feeds/${stockForm.feedId}/stock`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deltaKg: Number(stockForm.deltaKg),
        reason: stockForm.reason
      })
    });
    if (!res.ok) {
      const body = await res.json();
      throw new Error(body.message || "库存调整失败");
    }
    stockForm.deltaKg = 0;
    await loadData();
  } catch (error) {
    errorMessage.value = error.message || "库存调整失败";
  }
}

function stockStatus(feed) {
  return feed.stockKg <= feed.safetyStockKg ? "库存预警" : "库存正常";
}

onMounted(loadData);
</script>

<template>
  <main class="page">
    <header class="header">
      <h1>饲料管理系统</h1>
      <p>Node.js + Vue（无数据库，JSON 文件存储）</p>
      <div class="kpis">
        <span>饲料种类：{{ feeds.length }}</span>
        <span>预警数量：{{ warningCount }}</span>
      </div>
    </header>

    <p v-if="errorMessage" class="error">{{ errorMessage }}</p>
    <p v-if="loading" class="loading">数据加载中...</p>

    <section class="grid">
      <article class="card">
        <h2>新增饲料</h2>
        <form class="form" @submit.prevent="createFeed">
          <input v-model="createForm.id" placeholder="编号，如 F003" required />
          <input v-model="createForm.name" placeholder="名称" required />
          <input v-model="createForm.type" placeholder="类型" />
          <input v-model.number="createForm.stockKg" type="number" placeholder="库存(kg)" />
          <input v-model.number="createForm.safetyStockKg" type="number" placeholder="安全库存(kg)" />
          <input v-model.number="createForm.unitPrice" type="number" step="0.01" placeholder="单价(元/kg)" />
          <input v-model="createForm.supplier" placeholder="供应商" />
          <button type="submit">保存</button>
        </form>
      </article>

      <article class="card">
        <h2>库存调整</h2>
        <form class="form" @submit.prevent="adjustStock">
          <select v-model="stockForm.feedId" required>
            <option disabled value="">请选择饲料</option>
            <option v-for="feed in feeds" :key="feed.id" :value="feed.id">
              {{ feed.id }} - {{ feed.name }}
            </option>
          </select>
          <input v-model.number="stockForm.deltaKg" type="number" placeholder="+ 入库 / - 出库" />
          <input v-model="stockForm.reason" placeholder="原因，如 采购入库" />
          <button type="submit">提交调整</button>
        </form>
      </article>
    </section>

    <section class="card">
      <h2>库存列表</h2>
      <table>
        <thead>
          <tr>
            <th>编号</th>
            <th>名称</th>
            <th>类型</th>
            <th>库存(kg)</th>
            <th>安全库存</th>
            <th>单价(元/kg)</th>
            <th>供应商</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="feed in feeds" :key="feed.id">
            <td>{{ feed.id }}</td>
            <td>{{ feed.name }}</td>
            <td>{{ feed.type }}</td>
            <td>{{ feed.stockKg }}</td>
            <td>{{ feed.safetyStockKg }}</td>
            <td>{{ feed.unitPrice }}</td>
            <td>{{ feed.supplier }}</td>
            <td :class="{ warn: feed.stockKg <= feed.safetyStockKg }">
              {{ stockStatus(feed) }}
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="card">
      <h2>最近库存日志</h2>
      <ul class="logs">
        <li v-for="item in logs" :key="item.id">
          <strong>{{ item.feedName }}</strong>
          <span>变动 {{ item.deltaKg }}kg</span>
          <span>{{ item.reason }}</span>
          <time>{{ new Date(item.at).toLocaleString() }}</time>
        </li>
      </ul>
    </section>
  </main>
</template>
