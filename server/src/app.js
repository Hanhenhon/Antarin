const path = require("path");
const express = require("express");
const cors = require("cors");
const prisma = require("./config/db");
const authRoutes = require("./modules/auth/auth.routes");
const restaurantRoutes = require("./modules/restaurants/restaurant.routes");
const restaurantAdminRoutes = require("./modules/restaurants/restaurant.admin.routes");
const foodCategoryRoutes = require("./modules/foodcategories/foodcategory.routes");
const foodCategoryAdminRoutes = require("./modules/foodcategories/foodcategory.admin.routes");
const partnerRoutes = require("./modules/partner/partner.routes");
const errorHandler = require("./middleware/error");

const app = express();

app.use(cors());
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
app.use("/api/restaurants", restaurantRoutes);
app.use("/api/admin/restaurants", restaurantAdminRoutes);
app.use("/api/food-categories", foodCategoryRoutes);
app.use("/api/admin/food-categories", foodCategoryAdminRoutes);
app.use("/api/partner", partnerRoutes);

// harus paling bawah
app.use(errorHandler);

module.exports = app;