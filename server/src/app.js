const express = require("express");
const cors = require("cors");
const prisma = require("./config/db");
const authRoutes = require("./modules/auth/auth.routes");
const errorHandler = require("./middleware/error");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Express API berhasil dijalankan!" });
});

app.get("/api/health", async (req, res) => {
  const totalUsers = await prisma.user.count();
  res.json({ status: "ok", database: "connected", totalUsers });
});

app.use("/api/auth", authRoutes);


app.use(errorHandler);

module.exports = app;