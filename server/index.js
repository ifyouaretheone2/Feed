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
      logs: []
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

app.get("/api/feeds", async (_req, res) => {
  const data = await readData();
  res.json(data.feeds);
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

  data.logs = data.logs.slice(0, 50);
  await writeData(data);
  res.json(feed);
});

app.get("/api/logs", async (_req, res) => {
  const data = await readData();
  res.json(data.logs);
});

app.listen(PORT, () => {
  console.log(`Feed API is running: http://localhost:${PORT}`);
});
