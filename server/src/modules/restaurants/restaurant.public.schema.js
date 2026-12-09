const { z } = require("zod");
const { optionalNumber, pagination } = require("../../utils/query");

const location = {
  lat: optionalNumber(
    z.coerce.number().min(-90, "lat harus antara -90 dan 90").max(90, "lat harus antara -90 dan 90")
  ),
  lng: optionalNumber(
    z.coerce.number().min(-180, "lng harus antara -180 dan 180").max(180, "lng harus antara -180 dan 180")
  ),
};

const bothOrNone = (q) => (q.lat === undefined) === (q.lng === undefined);
const bothMessage = { message: "lat dan lng harus diisi bersamaan", path: ["lat"] };

const listRestaurantsQuerySchema = z
  .object({
    search: z.string().trim().optional(),
    categoryId: optionalNumber(z.coerce.number().int().positive()),
    city: z.string().trim().optional(),
    minPrice: optionalNumber(z.coerce.number().int().min(0)),
    maxPrice: optionalNumber(z.coerce.number().int().min(0)),
    ...location,
    maxDistanceKm: optionalNumber(z.coerce.number().positive().max(100)),
    sort: z.enum(["newest", "name", "distance"]).default("newest"),
    ...pagination,
  })
  .refine(bothOrNone, bothMessage)
  .refine((q) => !(q.sort === "distance" || q.maxDistanceKm !== undefined) || q.lat !== undefined, {
    message: "sort=distance dan maxDistanceKm butuh lat dan lng",
    path: ["lat"],
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: "minPrice tidak boleh lebih besar dari maxPrice",
    path: ["minPrice"],
  });

const detailQuerySchema = z.object(location).refine(bothOrNone, bothMessage);

module.exports = { listRestaurantsQuerySchema, detailQuerySchema };