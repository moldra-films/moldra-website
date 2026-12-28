import { bucketName } from "./r2Client";
import { getPrivate, putPrivate } from "./privateStore";
import fs from "fs";
import path from "path";

export interface Coupon {
  id: string;
  code: string;
  description?: string;
  discountType: "percentage" | "fixed";
  discountValue: number; // 100 = 100%, 20 = 20% or R$ 20
  active: boolean;
  maxUses?: number;
  usedCount: number;
  createdAt: string;
}

const R2_COUPONS_KEY = "db/coupons.json";
const LOCAL_COUPONS_PATH = path.join(process.cwd(), ".coupons-cache.json");

let inMemoryCoupons: Coupon[] | null = null;

export async function getCoupons(): Promise<Coupon[]> {
  if (inMemoryCoupons && inMemoryCoupons.length > 0) {
    return inMemoryCoupons;
  }

  // 1. Try pulling from Cloudflare R2. A read failure throws: never replace the
  // real coupon list because the storage was unreachable.
  if (bucketName) {
    const jsonStr = await getPrivate(R2_COUPONS_KEY);
    if (jsonStr) {
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed)) {
        inMemoryCoupons = parsed;
        return parsed;
      }
    }
  }

  // 2. Try loading from local fallback cache
  try {
    if (fs.existsSync(LOCAL_COUPONS_PATH)) {
      const localData = JSON.parse(fs.readFileSync(LOCAL_COUPONS_PATH, "utf-8"));
      if (Array.isArray(localData)) {
        inMemoryCoupons = localData;
        return localData;
      }
    }
  } catch {}

  // No coupons exist until an admin creates one (never seed public codes).
  return [];
}

export async function saveCoupons(coupons: Coupon[]): Promise<void> {
  inMemoryCoupons = coupons;

  // 1. Save to R2
  if (bucketName) {
    await putPrivate(R2_COUPONS_KEY, JSON.stringify(coupons, null, 2));
  }

  // 2. Save to local fallback cache
  try {
    fs.writeFileSync(LOCAL_COUPONS_PATH, JSON.stringify(coupons, null, 2), "utf-8");
  } catch {}
}

export async function findCoupon(code: string): Promise<Coupon | null> {
  if (!code) return null;
  const cleanCode = code.trim().toUpperCase();
  const coupons = await getCoupons();
  const match = coupons.find((c) => c.code.toUpperCase() === cleanCode && c.active);
  if (!match) return null;

  if (match.maxUses && match.usedCount >= match.maxUses) {
    return null;
  }

  return match;
}

export function calculateDiscount(
  coupon: Coupon,
  originalAmount: number
): { discountAmount: number; finalAmount: number; isFree: boolean } {
  const original = Math.max(0, originalAmount);
  let discountAmount = 0;

  if (coupon.discountType === "percentage") {
    const pct = Math.min(100, Math.max(0, coupon.discountValue));
    discountAmount = Math.round((original * (pct / 100)) * 100) / 100;
  } else {
    discountAmount = Math.min(original, Math.max(0, coupon.discountValue));
  }

  const finalAmount = Math.max(0, Math.round((original - discountAmount) * 100) / 100);
  return {
    discountAmount,
    finalAmount,
    isFree: finalAmount === 0,
  };
}

export async function incrementCouponUsage(code: string): Promise<void> {
  const cleanCode = code.trim().toUpperCase();
  const coupons = await getCoupons();
  let updated = false;

  const newCoupons = coupons.map((c) => {
    if (c.code.toUpperCase() === cleanCode) {
      updated = true;
      return { ...c, usedCount: (c.usedCount || 0) + 1 };
    }
    return c;
  });

  if (updated) {
    await saveCoupons(newCoupons);
  }
}
