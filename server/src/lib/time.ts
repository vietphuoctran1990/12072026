/** Múi giờ nhà hàng, mặc định UTC+7 (Việt Nam). Đổi qua biến môi trường TZ_OFFSET_HOURS. */
const TZ_OFFSET_HOURS = Number(process.env.TZ_OFFSET_HOURS ?? 7);

/** Trả về ngày (YYYY-MM-DD) theo giờ địa phương của nhà hàng. */
export function localDateStr(date: Date): string {
  const shifted = new Date(date.getTime() + TZ_OFFSET_HOURS * 3600_000);
  return shifted.toISOString().slice(0, 10);
}
