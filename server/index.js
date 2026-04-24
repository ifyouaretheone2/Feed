const express = require("express");
const cors = require("cors");
const fs = require("fs/promises");
const path = require("path");

const app = express();
const PORT = 3001;
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "feeds.json");

app.use(cors());
app.use(express.json());

async function ensureDataFile() {
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const seed = {
      feeds: [
        {
          id: "F001",
          name: "乳猪配合饲料",
          type: "配合料",
          stockKg: 1200,
          safetyStockKg: 300,
          unitPrice: 3.5,
          supplier: "华牧供应",
          updatedAt: new Date().toISOString()
        },
        {
          id: "F002",
          name: "蛋鸡预混料",
          type: "预混料",
          stockKg: 680,
          safetyStockKg: 200,
          unitPrice: 6.2,
          supplier: "丰源饲料",
          updatedAt: new Date().toISOString()
        }
      ],
      logs: [],
      orders: []
    };
    await fs.writeFile(DATA_FILE, JSON.stringify(seed, null, 2), "utf-8");
  }
}

async function readData() {
  await ensureDataFile();
  const raw = await fs.readFile(DATA_FILE, "utf-8");
  return JSON.parse(raw);
}

async function writeData(data) {
  await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), "utf-8");
}

function normalizeNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function generateOrderId(type) {
  const prefix = type === "in" ? "RK" : "CK";
  const timestamp = Date.now().toString();
  return `${prefix}${timestamp}`;
}

function getDaysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

app.get("/api/feeds", async (req, res) => {
  const data = await readData();
  let feeds = [...data.feeds];

  const search = req.query.search?.trim();
  if (search) {
    feeds = feeds.filter(
      (f) =>
        f.id.toLowerCase().includes(search.toLowerCase()) ||
        f.name.toLowerCase().includes(search.toLowerCase())
    );
  }

  const stockStatus = req.query.stockStatus;
  if (stockStatus === "warning") {
    feeds = feeds.filter((f) => f.stockKg <= f.safetyStockKg);
  } else if (stockStatus === "normal") {
    feeds = feeds.filter((f) => f.stockKg > f.safetyStockKg);
  }

  const sortBy = req.query.sortBy || "id";
  const sortOrder = req.query.sortOrder === "desc" ? -1 : 1;
  feeds.sort((a, b) => {
    if (typeof a[sortBy] === "number") {
      return (a[sortBy] - b[sortBy]) * sortOrder;
    }
    return String(a[sortBy]).localeCompare(String(b[sortBy])) * sortOrder;
  });

  const page = normalizeNumber(req.query.page, 1);
  const pageSize = normalizeNumber(req.query.pageSize, 10);
  const total = feeds.length;
  const startIndex = (page - 1) * pageSize;
  const paginatedFeeds = feeds.slice(startIndex, startIndex + pageSize);

  res.json({
    data: paginatedFeeds,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    }
  });
});

app.get("/api/feeds/all", async (_req, res) => {
  const data = await readData();
  res.json(data.feeds);
});

app.get("/api/feeds/:id", async (req, res) => {
  const data = await readData();
  const feed = data.feeds.find((f) => f.id === req.params.id);
  if (!feed) {
    return res.status(404).json({ message: "未找到该饲料" });
  }
  res.json(feed);
});

app.post("/api/feeds", async (req, res) => {
  const data = await readData();
  const { id, name, type, stockKg, safetyStockKg, unitPrice, supplier } = req.body;

  if (!id || !name) {
    return res.status(400).json({ message: "id 和 name 为必填项" });
  }

  const exists = data.feeds.some((item) => item.id === id);
  if (exists) {
    return res.status(409).json({ message: "饲料编号已存在" });
  }

  const feed = {
    id: String(id).trim(),
    name: String(name).trim(),
    type: String(type || "未分类").trim(),
    stockKg: normalizeNumber(stockKg),
    safetyStockKg: normalizeNumber(safetyStockKg),
    unitPrice: normalizeNumber(unitPrice),
    supplier: String(supplier || "未知供应商").trim(),
    updatedAt: new Date().toISOString()
  };

  data.feeds.push(feed);
  await writeData(data);
  res.status(201).json(feed);
});

app.patch("/api/feeds/:id/stock", async (req, res) => {
  const { id } = req.params;
  const deltaKg = normalizeNumber(req.body.deltaKg);
  const reason = String(req.body.reason || "库存调整").trim();

  const data = await readData();
  const feed = data.feeds.find((item) => item.id === id);

  if (!feed) {
    return res.status(404).json({ message: "未找到该饲料" });
  }

  const nextStock = feed.stockKg + deltaKg;
  if (nextStock < 0) {
    return res.status(400).json({ message: "库存不能小于 0" });
  }

  feed.stockKg = nextStock;
  feed.updatedAt = new Date().toISOString();

  data.logs.unshift({
    id: `${Date.now()}`,
    feedId: id,
    feedName: feed.name,
    deltaKg,
    reason,
    at: new Date().toISOString()
  });

  data.logs = data.logs.slice(0, 100);
  await writeData(data);
  res.json(feed);
});

app.get("/api/logs", async (req, res) => {
  const data = await readData();
  let logs = [...data.logs];

  const feedId = req.query.feedId;
  if (feedId) {
    logs = logs.filter((l) => l.feedId === feedId);
  }

  const page = normalizeNumber(req.query.page, 1);
  const pageSize = normalizeNumber(req.query.pageSize, 20);
  const total = logs.length;
  const startIndex = (page - 1) * pageSize;
  const paginatedLogs = logs.slice(startIndex, startIndex + pageSize);

  res.json({
    data: paginatedLogs,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    }
  });
});

app.get("/api/orders", async (req, res) => {
  const data = await readData();
  let orders = [...data.orders];

  const type = req.query.type;
  if (type) {
    orders = orders.filter((o) => o.type === type);
  }

  const status = req.query.status;
  if (status) {
    orders = orders.filter((o) => o.status === status);
  }

  orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const page = normalizeNumber(req.query.page, 1);
  const pageSize = normalizeNumber(req.query.pageSize, 10);
  const total = orders.length;
  const startIndex = (page - 1) * pageSize;
  const paginatedOrders = orders.slice(startIndex, startIndex + pageSize);

  res.json({
    data: paginatedOrders,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    }
  });
});

app.get("/api/orders/:id", async (req, res) => {
  const data = await readData();
  const order = data.orders.find((o) => o.id === req.params.id);
  if (!order) {
    return res.status(404).json({ message: "未找到该单据" });
  }
  res.json(order);
});

app.post("/api/orders", async (req, res) => {
  const data = await readData();
  const { type, items, operator, remark } = req.body;

  if (!type || !["in", "out"].includes(type)) {
    return res.status(400).json({ message: "单据类型错误" });
  }

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "请添加单据明细" });
  }

  for (const item of items) {
    const feed = data.feeds.find((f) => f.id === item.feedId);
    if (!feed) {
      return res.status(400).json({ message: `未找到饲料: ${item.feedId}` });
    }

    const quantity = normalizeNumber(item.quantity);
    if (quantity <= 0) {
      return res.status(400).json({ message: `明细数量必须大于 0` });
    }

    if (type === "out" && feed.stockKg < quantity) {
      return res.status(400).json({ message: `饲料 ${feed.name} 库存不足` });
    }
  }

  const orderId = generateOrderId(type);
  const order = {
    id: orderId,
    type,
    items: items.map((item) => {
      const feed = data.feeds.find((f) => f.id === item.feedId);
      return {
        feedId: item.feedId,
        feedName: feed.name,
        quantity: normalizeNumber(item.quantity),
        unitPrice: feed.unitPrice,
        remark: item.remark || ""
      };
    }),
    operator: String(operator || "系统管理员").trim(),
    remark: String(remark || "").trim(),
    status: "draft",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  data.orders.unshift(order);
  await writeData(data);
  res.status(201).json(order);
});

app.post("/api/orders/:id/submit", async (req, res) => {
  const data = await readData();
  const order = data.orders.find((o) => o.id === req.params.id);

  if (!order) {
    return res.status(404).json({ message: "未找到该单据" });
  }

  if (order.status !== "draft") {
    return res.status(400).json({ message: "该单据已提交" });
  }

  for (const item of order.items) {
    const feed = data.feeds.find((f) => f.id === item.feedId);
    if (!feed) {
      return res.status(400).json({ message: `未找到饲料: ${item.feedId}` });
    }

    const deltaKg = order.type === "in" ? item.quantity : -item.quantity;
    const nextStock = feed.stockKg + deltaKg;

    if (nextStock < 0) {
      return res.status(400).json({ message: `饲料 ${feed.name} 库存不足` });
    }

    feed.stockKg = nextStock;
    feed.updatedAt = new Date().toISOString();

    data.logs.unshift({
      id: `${Date.now()}-${feed.id}`,
      feedId: feed.id,
      feedName: feed.name,
      deltaKg,
      reason: `${order.type === "in" ? "入库" : "出库"}单 ${order.id}`,
      orderId: order.id,
      at: new Date().toISOString()
    });
  }

  order.status = "submitted";
  order.submittedAt = new Date().toISOString();
  order.updatedAt = new Date().toISOString();

  data.logs = data.logs.slice(0, 100);
  await writeData(data);
  res.json(order);
});

app.delete("/api/orders/:id", async (req, res) => {
  const data = await readData();
  const orderIndex = data.orders.findIndex((o) => o.id === req.params.id);

  if (orderIndex === -1) {
    return res.status(404).json({ message: "未找到该单据" });
  }

  const order = data.orders[orderIndex];
  if (order.status !== "draft") {
    return res.status(400).json({ message: "只能删除草稿状态的单据" });
  }

  data.orders.splice(orderIndex, 1);
  await writeData(data);
  res.json({ message: "删除成功" });
});

app.get("/api/warnings", async (_req, res) => {
  const data = await readData();

  const lowStockFeeds = data.feeds.filter((f) => f.stockKg <= f.safetyStockKg);

  const sevenDaysAgo = getDaysAgo(7);
  const thirtyDaysAgo = getDaysAgo(30);

  const consumptionPredictions = data.feeds.map((feed) => {
    const outLogs = data.logs.filter(
      (l) => l.feedId === feed.id && l.deltaKg < 0
    );

    const sevenDayOutLogs = outLogs.filter((l) => l.at >= sevenDaysAgo);
    const thirtyDayOutLogs = outLogs.filter((l) => l.at >= thirtyDaysAgo);

    const sevenDayConsumption = Math.abs(
      sevenDayOutLogs.reduce((sum, l) => sum + l.deltaKg, 0)
    );
    const thirtyDayConsumption = Math.abs(
      thirtyDayOutLogs.reduce((sum, l) => sum + l.deltaKg, 0)
    );

    const sevenDayAvg = sevenDayConsumption / 7;
    const thirtyDayAvg = thirtyDayConsumption / 30;

    const avgDailyConsumption = thirtyDayAvg > 0 ? thirtyDayAvg : sevenDayAvg;

    let daysUntilStockout = null;
    let stockoutDate = null;

    if (avgDailyConsumption > 0 && feed.stockKg > 0) {
      daysUntilStockout = Math.floor(feed.stockKg / avgDailyConsumption);
      const stockout = new Date();
      stockout.setDate(stockout.getDate() + daysUntilStockout);
      stockoutDate = stockout.toISOString();
    }

    return {
      feedId: feed.id,
      feedName: feed.name,
      currentStock: feed.stockKg,
      safetyStock: feed.safetyStockKg,
      sevenDayConsumption,
      thirtyDayConsumption,
      avgDailyConsumption: avgDailyConsumption.toFixed(2),
      daysUntilStockout,
      stockoutDate,
      isLowStock: feed.stockKg <= feed.safetyStockKg,
      isUrgent: daysUntilStockout !== null && daysUntilStockout <= 7
    };
  });

  const urgentPredictions = consumptionPredictions.filter((p) => p.isUrgent);

  res.json({
    lowStockFeeds,
    consumptionPredictions,
    urgentPredictions,
    summary: {
      lowStockCount: lowStockFeeds.length,
      urgentCount: urgentPredictions.length,
      totalFeeds: data.feeds.length
    }
  });
});

app.get("/api/dashboard", async (_req, res) => {
  const data = await readData();

  const lowStockFeeds = data.feeds.filter((f) => f.stockKg <= f.safetyStockKg);

  const today = new Date().toISOString().split("T")[0];
  const todayOrders = data.orders.filter(
    (o) => o.createdAt.split("T")[0] === today
  );

  const todayInOrders = todayOrders.filter((o) => o.type === "in");
  const todayOutOrders = todayOrders.filter((o) => o.type === "out");

  const todayInQuantity = todayInOrders.reduce((sum, o) => {
    return sum + o.items.reduce((s, i) => s + i.quantity, 0);
  }, 0);

  const todayOutQuantity = todayOutOrders.reduce((sum, o) => {
    return sum + o.items.reduce((s, i) => s + i.quantity, 0);
  }, 0);

  const totalStockValue = data.feeds.reduce(
    (sum, f) => sum + f.stockKg * f.unitPrice,
    0
  );

  res.json({
    feeds: {
      total: data.feeds.length,
      lowStock: lowStockFeeds.length,
      normal: data.feeds.length - lowStockFeeds.length
    },
    orders: {
      today: {
        in: todayInOrders.length,
        out: todayOutOrders.length,
        inQuantity: todayInQuantity,
        outQuantity: todayOutQuantity
      },
      total: data.orders.length
    },
    stock: {
      totalValue: totalStockValue.toFixed(2)
    }
  });
});

app.listen(PORT, () => {
  console.log(`Feed API is running: http://localhost:${PORT}`);
});
