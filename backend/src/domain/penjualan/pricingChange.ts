const AMOUNT_FIELDS = [
  "hargaDasar",
  "diskonPenjualan",
  "bookingFee",
  "plafonAwal",
  "biayaKpr",
  "plafonKredit",
  "dpDibayar",
  "dpTidakDibayar",
  "nilaiPengajuanKpr",
  "dp",
  "hargaJual",
] as const;

type Fields = Record<string, unknown>;

// money reaches here as Decimal, number, or string; empty counts as zero
const amount = (value: unknown): number => Number(value ?? 0);

const extraCosts = (value: unknown): string =>
  JSON.stringify(
    Array.isArray(value)
      ? value.map((cost: Fields) => [cost.nama, amount(cost.nominal)])
      : [],
  );

/** True when an edit touches the price, so saving a bank name or phone never recalculates a sale. */
export function hasPricingChange(current: object, input: object): boolean {
  const old = current as Fields;
  const next = input as Fields;

  return (
    (next.caraPembayaran !== undefined && next.caraPembayaran !== old.caraPembayaran) ||
    AMOUNT_FIELDS.some(
      (field) => next[field] !== undefined && amount(next[field]) !== amount(old[field]),
    ) ||
    extraCosts(next.biayaTambahan) !== "[]" ||
    (next.biayaTambahanKpr !== undefined &&
      extraCosts(next.biayaTambahanKpr) !== extraCosts(old.tambahanKpr))
  );
}
