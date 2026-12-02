const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');
const API_SECRET = 'sitecreate_secret_2025'; // Ключ безопасности

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.static(__dirname));

// ===== БАЗА ДАННЫХ (файл data.json) =====
function loadData() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      const init = { visitors: 0, orders: [], sites: [], income: 0 };
      fs.writeFileSync(DATA_FILE, JSON.stringify(init, null, 2));
      return init;
    }
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch (e) {
    return { visitors: 0, orders: [], sites: [], income: 0 };
  }
}

function saveData(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
    return true;
  } catch (e) { return false; }
}

// Защита админских запросов
function requireAuth(req, res, next) {
  if (req.headers['x-api-secret'] !== API_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

// ===== API ДЛЯ КЛИЕНТОВ =====
// Получить работы для портфолио
app.get('/api/public', (req, res) => {
  const data = loadData();
  res.json({ sites: data.sites, visitors: data.visitors });
});

// Получить данные для главной (счётчики)
app.get('/api/data', (req, res) => {
  const data = loadData();
  res.json({ sites: data.sites, visitors: data.visitors });
});

// Оставить заявку
app.post('/api/orders', (req, res) => {
  const { name, contact, type, comment } = req.body;
  if (!name || !contact) {
    return res.status(400).json({ error: 'Имя и контакт обязательны' });
  }
  const data = loadData();
  const order = {
    id: 'o_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    name: String(name).slice(0, 100),
    contact: String(contact).slice(0, 100),
    type: type || 'Другое',
    comment: String(comment || '').slice(0, 500),
    status: 'new',
    date: Date.now(),
    paid: false
  };
  data.orders.push(order);
  data.visitors = (data.visitors || 0) + 1;
  saveData(data);
  res.json({ ok: true, order });
});

// ===== API ДЛЯ ВЛАДЕЛЬЦА (С ПАРОЛЕМ) =====
// Полная статистика
app.get('/api/admin/data', requireAuth, (req, res) => {
  res.json(loadData());
});

// Сменить статус заявки (Приняли / Готово)
app.patch('/api/orders/:id', requireAuth, (req, res) => {
  const data = loadData();
  const order = data.orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Not found' });
  
  order.status = req.body.status;
  
  if (order.status === 'done' && !order.paid) {
    const prices = {
      'Автосалон': 45000, 'Сайт для автосалона': 45000,
      'Парикмахерская': 25000, 'Сайт для парикмахерской': 25000,
      'Интернет-магазин': 60000,
      'Кафе / Ресторан': 30000, 'Сайт для кафе/ресторана': 30000,
      'Корпоративный': 40000, 'Корпоративный сайт': 40000,
      'Лендинг': 20000, 'Другое': 30000
    };
    const price = prices[order.type] || 30000;
    data.income = (data.income || 0) + price;
    order.paid = true;
    order.paidAmount = price;
  }
  saveData(data);
  res.json({ ok: true, order });
});

// Удалить заявку
app.delete('/api/orders/:id', requireAuth, (req, res) => {
  const data = loadData();
  const idx = data.orders.findIndex(o => o.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  data.orders.splice(idx, 1);
  saveData(data);
  res.json({ ok: true });
});

// Добавить работу в портфолио
app.post('/api/sites', requireAuth, (req, res) => {
  const { name, url, desc, type } = req.body;
  if (!name || !url) return res.status(400).json({ error: 'Название и ссылка обязательны' });
  const data = loadData();
  const site = {
    id: 's_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    name, url, desc: desc || '', type: type || 'Другое', date: Date.now()
  };
  data.sites.push(site);
  saveData(data);
  res.json({ ok: true, site });
});

// Удалить работу
app.delete('/api/sites/:id', requireAuth, (req, res) => {
  const data = loadData();
  const idx = data.sites.findIndex(s => s.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  data.sites.splice(idx, 1);
  saveData(data);
  res.json({ ok: true });
});

// Сброс
app.post('/api/reset', requireAuth, (req, res) => {
  saveData({ visitors: 0, orders: [], sites: [], income: 0 });
  res.json({ ok: true });
});

// Отдаём сайт для всех остальных путей
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n🚀 Сервер запущен: http://localhost:${PORT}`);
  console.log(`🔐 Пароль админки: admin2025`);
  console.log(`🔑 API ключ: ${API_SECRET}\n`);
});