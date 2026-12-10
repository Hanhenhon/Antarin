const prisma = require("../../config/db");
const { dashboardSchema } = require("./dashboard.schema");
const { formatDateToIndonesian } = require("../../utils/openStatus");

function getDateRange(query) {
  const fromStr = query.from || undefined;
  const toStr = query.to || undefined;

  const now = new Date();
  const todayJakarta = new Date(
    now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" })
  );
  todayJakarta.setHours(23, 59, 59, 999);

  let fromDate, toDate;

  if (fromStr && toStr) {
    fromDate = new Date(fromStr + "T00:00:00");
    toDate = new Date(toStr + "T23:59:59.999");
  } else {
    // Default: 30 hari sebelum hari ini sampai hari ini (zona Jakarta)
    toDate = new Date(todayJakarta);
    fromDate = new Date(todayJakarta);
    fromDate.setDate(fromDate.getDate() - 30);
    fromDate.setHours(0, 0, 0, 0);
  }

  return { fromDate, toDate };
}

async function summary(req, res) {
  const query = dashboardSchema.summary.parse(req.query);
  const { fromDate, toDate } = getDateRange(query);

  const where = {
    restaurantId: req.restaurant.id,
    status: "COMPLETED",
    createdAt: {
      gte: fromDate,
      lte: toDate,
    },
  };

  const orders = await prisma.order.findMany({
      where,
      include: {
        payment: true,
        restaurant: true,
      },
      orderBy: { createdAt: "desc" },
    });

  const grossSales = orders.reduce(
    (sum, o) => sum + (o.subtotal ?? 0),
    0
  );
  const commission = orders.reduce(
    (sum, o) => sum + (o.commissionAmount ?? 0),
    0
  );
  const netEarning = orders.reduce(
    (sum, o) => sum + (o.restaurantEarning ?? 0),
    0
  );
  const totalOrders = orders.length;
  const averageOrder = totalOrders > 0 ? grossSales / totalOrders : 0;

  // Group by payment method
  const byPayment = {};
  orders.forEach((o) => {
    const method = o.payment?.method ?? "UNKNOWN";
    if (!byPayment[method]) {
      byPayment[method] = { orders: 0, earning: 0 };
    }
    byPayment[method].orders += 1;
    byPayment[method].earning += o.restaurantEarning ?? 0;
  });

  const paymentMethod = Object.entries(byPayment).map(
    ([method, data]) => ({
      method,
      orders: data.orders,
      earning: Math.round(data.earning),
    })
  );

  res.json({
    period: {
      from: formatDateToIndonesian(fromDate),
      to: formatDateToIndonesian(toDate),
    },
    totals: {
      grossSales,
      commission,
      netEarning,
      totalOrders,
      averageOrder: Math.round(averageOrder),
    },
    byPaymentMethod: paymentMethod,
  });
}

async function sales(req, res) {
  const query = dashboardSchema.sales.parse(req.query);
  const { fromDate, toDate } = getDateRange(query);
  const granularity = query.granularity; // hanya "day"

  const orders = await prisma.order.findMany({
    where: {
      restaurantId: req.restaurant.id,
      status: "COMPLETED",
      createdAt: {
        gte: fromDate,
        lte: toDate,
      },
    },
    include: {
      payment: true,
      restaurant: true,
    },
    orderBy: { createdAt: "desc" },
  });

  // Bucket by date (zona Jakarta, key = YYYY-MM-DD)
  const buckets = {};
  const dateRange = [];
  let current = new Date(fromDate);
  current.setHours(0, 0, 0, 0);
  const end = new Date(toDate);
  end.setHours(23, 59, 59, 999);

  // Generate semua hari di range
  while (current <= end) {
    const dayKey = current.toISOString().split("T")[0];
    dateRange.push(dayKey);
    buckets[dayKey] = { orders: 0, grossSales: 0, earning: 0 };
    // next day
    current = new Date(current);
    current.setDate(current.getDate() + 1);
  }

  // Fill data
  orders.forEach((o) => {
    const createdAtJakarta = new Date(
      o.createdAt.toLocaleString("en-US", { timeZone: "Asia/Jakarta" })
    );
    createdAtJakarta.setHours(0, 0, 0, 0);
    const dayKey = createdAtJakarta.toISOString().split("T")[0];

    if (buckets[dayKey]) {
      buckets[dayKey].orders += 1;
      buckets[dayKey].grossSales += o.subtotal ?? 0;
      buckets[dayKey].earning += o.restaurantEarning ?? 0;
    }
  });

  const data = dateRange.map((day) => ({
    date: day,
    orders: buckets[day].orders,
    grossSales: buckets[day].grossSales,
    earning: Math.round(buckets[day].earning),
  }));

  res.json({
    period: {
      from: formatDateToIndonesian(fromDate),
      to: formatDateToIndonesian(toDate),
    },
    granularity,
    data,
  });
}

async function transactions(req, res) {
  const query = dashboardSchema.transactions.parse(req.query);
  const { fromDate, toDate } = getDateRange(query);
  const { page, limit } = query;
  const statusFilter =
    query.status === "" ? undefined : query.status; // kalo kosong = filter semua

  const where = {
    restaurantId: req.restaurant.id,
    createdAt: {
      gte: fromDate,
      lte: toDate,
    },
    ...(statusFilter && { status: statusFilter }),
  };

  const [items, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: {
        payment: true,
        items: { select: { quantity: true } },
        customer: {
          select: { name: true },
        },
        restaurant: {
          select: { name: true },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.order.count({ where }),
  ]);

  const data = items.map((o) => ({
    id: o.id,
    orderCode: o.orderCode,
    date: formatDateToIndonesian(new Date(o.createdAt)),
    customerName: o.customer?.name ?? "Tidak diketahui",
    restaurantName: o.restaurant?.name ?? "-",
    itemsCount: o.items?.reduce((sum, i) => sum + i.quantity, 0) ?? 0,
    subtotal: o.subtotal ?? 0,
    commission: o.commissionAmount ?? 0,
    netEarning: o.restaurantEarning ?? 0,
    paymentMethod: o.payment?.method ?? "-",
    status: o.status,
  }));

  res.json({
    data,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

module.exports = { summary, sales, transactions };