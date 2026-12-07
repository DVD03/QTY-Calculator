import mongoose, { Schema } from "mongoose";

const ProductSchema = new Schema({
  name: { type: String, required: true },
  grossPrice: { type: Number, default: 0 }, // base currency per m² (replaces the sand paper cost)
});

const SupplierSchema = new Schema(
  {
    name: { type: String, required: true },
    products: { type: [ProductSchema], default: [] },
  },
  { timestamps: true, collection: "Suppliers" }
);

export const Supplier = mongoose.models.Supplier || mongoose.model("Supplier", SupplierSchema);

export interface SupplierView {
  id: string;
  name: string;
  products: { id: string; name: string; grossPrice: number }[];
}

export function toSupplierView(d: any): SupplierView {
  return {
    id: String(d._id),
    name: d.name,
    products: (d.products || []).map((p: any) => ({ id: String(p._id), name: p.name, grossPrice: Number(p.grossPrice) || 0 })),
  };
}

/** Clean admin input for a supplier. Products keep their id when they have one. */
export function sanitizeSupplier(b: any) {
  const name = String(b?.name ?? "").trim().slice(0, 120);
  const products = (Array.isArray(b?.products) ? b.products : [])
    .map((p: any) => {
      const price = parseFloat(String(p?.grossPrice));
      const out: any = { name: String(p?.name ?? "").trim().slice(0, 120), grossPrice: Number.isFinite(price) && price > 0 ? price : 0 };
      if (p?.id && mongoose.isValidObjectId(p.id)) out._id = p.id;
      return out;
    })
    .filter((p: any) => p.name)
    .slice(0, 2000);
  return { name, products };
}
