const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const prisma = require("./config/db");
const authRoutes = require("./modules/auth/auth.routes");
const restaurantRoutes = require("./modules/restaurants/restaurant.routes");
const restaurantAdminRoutes = require("./modules/restaurants/restaurant.admin.routes");
const foodCategoryRoutes = require("./modules/foodcategories/foodcategory.routes");
const foodCategoryAdminRoutes = require("./modules/foodcategories/foodcategory.admin.routes");
const partnerRoutes = require("./modules/partner/partner.routes");
const partnerOrderRoutes = require("./modules/partner/partnerOrder.routes");
const checkoutRoutes = require("./modules/orders/checkout.routes");
const orderRoutes = require("./modules/orders/order.routes");
const settingsRoutes = require("./modules/settings/settings.routes");
const addressRoutes = require("./modules/addresses/address.routes");
const cartRoutes = require("./modules/cart/cart.routes");
const menuPublicRoutes = require("./modules/menus/menu.public.routes");
const deliveryRoutes = require("./modules/delivery/delivery.routes");
const driverRoutes = require("./modules/driver/driver.routes");
const driverAdminRoutes = require("./modules/driver/driver.admin.routes");
const adminDashboardRoutes = require("./modules/admin/dashboard.routes");
const voucherRoutes = require("./modules/voucher/voucher.routes");
const voucherCustomerRoutes = require("./modules/voucher/voucher.customer.routes");
const customerRoutes = require("./modules/customer/customer.routes");
const errorHandler = require("./middleware/error");

const app = express();

// Rate limit: 5000 request per 15 menit per IP (protective but won't break smoke test)
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5000,
  message: { message: "Terlalu banyak request, coba lagi 15 menit" },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(cors());
app.use(helmet());
app.use(limiter);
app.use(express.json());

// foto restoran & menu itu publik. folder dokumen (KTP) sengaja TIDAK di-serve
app.use(
  "/uploads/images",
  express.static(path.join(__dirname, "../uploads/images"), {
    setHeaders: (res) => res.set("X-Content-Type-Options", "nosniff"),
  })
);

app.get("/", (req, res) => {
  res.json({ message: "Express API berhasil dijalankan!" });
});

app.get("/api/health", async (req, res) => {
  const totalUsers = await prisma.user.count();
  res.json({ status: "ok", database: "connected", totalUsers });
});

app.use("/api/auth", authRoutes);
app.use("/api/customer", customerRoutes);
app.use("/api/restaurants", restaurantRoutes);
app.use("/api/admin/restaurants", restaurantAdminRoutes);
app.use("/api/food-categories", foodCategoryRoutes);
app.use("/api/admin/food-categories", foodCategoryAdminRoutes);
app.use("/api/menus", menuPublicRoutes);
app.use("/api/admin/settings", settingsRoutes);
app.use("/api/addresses", addressRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/checkout", checkoutRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/partner", partnerRoutes);
app.use("/api/driver", driverRoutes);
app.use("/api/admin/drivers", driverAdminRoutes);
app.use("/api/admin/dashboard", adminDashboardRoutes);
app.use("/api/admin/vouchers", voucherRoutes);
app.use("/api/vouchers", voucherCustomerRoutes);

// harus paling bawah
app.use(errorHandler);

module.exports = app;