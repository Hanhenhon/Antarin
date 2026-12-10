const { z } = require("zod");

const deliverySchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

module.exports = { deliverySchema };