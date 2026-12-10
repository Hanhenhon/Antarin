// ubah id dari URL jadi angka, kalau ngaco (abc, -1, 0, kegedean) -> 400
function toId(value) {
  const id = Number(value);

  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    const err = new Error("ID tidak valid");
    err.status = 400;
    throw err;
  }
  return id;
}

module.exports = toId;