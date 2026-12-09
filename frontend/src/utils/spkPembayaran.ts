import {
  buildAllSpkKasbonTargetLabel,
  buildAllSpkPembayaranJenisLabel,
  buildAllTerminUiColors,
  buildSpkKasbonTargetLabel,
  buildSpkPembayaranJenisLabel,
  buildTerminUiColors,
  getKasbonTargetSteps,
  getPrerequisiteTerminJenis,
  getSpkTerminScheme,
  getTerminStep,
  type SpkKasbonTargetTermin,
  type SpkTerminPembayaranJenis,
  type SpkTerminSchemeInput,
  type SpkTerminSchemeKey,
  type SpkTerminStepConfig,
} from './spkTerminScheme';

export type {
  SpkCustomTerminStep,
  SpkKasbonTargetTermin,
  SpkTerminPembayaranJenis,
  SpkTerminSchemeInput,
  SpkTerminSchemeKey,
} from './spkTerminScheme';

export type SpkTerminSchemeParam = SpkTerminSchemeKey | SpkTerminSchemeInput;

export type SpkPembayaranJenis = SpkTerminPembayaranJenis | 'KASBON' | 'UPAH';
export type SpkPembayaranStatus =
  | 'MENUNGGU_PEMBAYARAN'
  | 'MENUNGGU_PERSETUJUAN'
  | 'MENUNGGU_APPROVAL_ADMIN'
  | 'SUDAH_DIBAYAR'
  | 'DRAFT';

export const SPK_PROGRESS_TERMIN_55 = 55;
export const SPK_PROGRESS_TERMIN_100 = 100;

export const SPK_PEMBAYARAN_JENIS_LABEL = buildAllSpkPembayaranJenisLabel();
export const SPK_KASBON_TARGET_LABEL = buildAllSpkKasbonTargetLabel();

export const JENIS_UI_COLOR: Record<
  SpkPembayaranJenis,
  { badge: string; row: string; text: string }
> = {
  ...buildAllTerminUiColors(),
  KASBON: {
    badge: 'bg-orange-100 text-orange-900 border-orange-200',
    row: 'bg-orange-50/60',
    text: 'text-orange-800',
  },
  UPAH: {
    badge: 'bg-teal-100 text-teal-900 border-teal-200',
    row: 'bg-teal-50/60',
    text: 'text-teal-800',
  },
};

export function getJenisUiColor(
  jenis: SpkPembayaranJenis,
  terminScheme: SpkTerminSchemeParam = 'RUMAH_DEFAULT',
) {
  if (jenis === 'KASBON' || jenis === 'UPAH') {
    return JENIS_UI_COLOR[jenis];
  }
  return (
    buildTerminUiColors(terminScheme)[jenis] ??
    JENIS_UI_COLOR[jenis] ??
    JENIS_UI_COLOR.RETENSI
  );
}

export const SPK_PEMBAYARAN_STATUS_LABEL: Record<SpkPembayaranStatus, string> = {
  MENUNGGU_PERSETUJUAN: 'Menunggu Pengawas',
  MENUNGGU_APPROVAL_ADMIN: 'Menunggu Admin',
  MENUNGGU_PEMBAYARAN: 'Menunggu Finance',
  SUDAH_DIBAYAR: 'Sudah Dibayar',
  DRAFT: 'Draft',
};

export interface SpkNominalInput {
  nilaiKontrak: number;
}

export interface SpkPembayaranCalcRow {
  id?: number;
  jenis: SpkPembayaranJenis;
  status: SpkPembayaranStatus;
  nominal: number;
  mengurangiTermin?: SpkKasbonTargetTermin | null;
  isMandorSendiri?: boolean | null;
}

export interface SpkPengurangTerminRow {
  id?: number;
  jenis: SpkPembayaranJenis;
  nominal: number;
  mengurangiTermin?: SpkKasbonTargetTermin | null;
  isMandorSendiri?: boolean | null;
}

export interface PengurangWaterfallResult {
  byTarget: Partial<Record<SpkKasbonTargetTermin, number>>;
  overflow: number;
}

export type TerminPaymentStatus = Partial<Record<SpkKasbonTargetTermin, boolean>>;

function isPengurangJenis(jenis: SpkPembayaranJenis): jenis is 'KASBON' | 'UPAH' {
  return jenis === 'KASBON' || jenis === 'UPAH';
}

function sortPengurangRows(rows: SpkPengurangTerminRow[]): SpkPengurangTerminRow[] {
  return [...rows]
    .filter((p) => isPengurangJenis(p.jenis) && !p.isMandorSendiri)
    .sort((a, b) => (a.id ?? Number.MAX_SAFE_INTEGER) - (b.id ?? Number.MAX_SAFE_INTEGER));
}

function getTargetBrutoMap(
  scheme: SpkTerminStepConfig[],
  nilaiKontrak: number,
): Record<SpkKasbonTargetTermin, number> {
  const map = {} as Record<SpkKasbonTargetTermin, number>;
  for (const step of getKasbonTargetSteps(scheme)) {
    map[step.jenis] = nilaiKontrak * step.kontrakFraction;
  }
  return map;
}

export function getTerminPaymentStatus(
  pembayaranList: SpkPembayaranCalcRow[],
  terminScheme: SpkTerminSchemeParam = 'RUMAH_DEFAULT',
): TerminPaymentStatus {
  const scheme = getSpkTerminScheme(terminScheme);
  const status: TerminPaymentStatus = {};
  for (const step of getKasbonTargetSteps(scheme)) {
    const row = pembayaranList.find((p) => p.jenis === step.jenis && !p.isMandorSendiri);
    status[step.jenis] = row?.status === 'SUDAH_DIBAYAR';
  }
  return status;
}

export interface GetKasbonTargetTerminOptions {
  nilaiKontrak?: number;
  pengurangRows?: SpkPengurangTerminRow[];
  terminScheme?: SpkTerminSchemeParam;
}

export function getKasbonTargetTermin(
  pembayaranList: SpkPembayaranCalcRow[],
  options?: GetKasbonTargetTerminOptions,
): SpkKasbonTargetTermin | null {
  const terminScheme = options?.terminScheme ?? 'RUMAH_DEFAULT';
  const scheme = getSpkTerminScheme(terminScheme);
  const targets = getKasbonTargetSteps(scheme);
  const terminStatus = getTerminPaymentStatus(pembayaranList, terminScheme);

  for (const step of targets) {
    const target = step.jenis;
    const terminRow = pembayaranList.find((p) => p.jenis === step.jenis);

    if (!terminRow || terminRow.status !== 'SUDAH_DIBAYAR') {
      if (
        options?.nilaiKontrak != null &&
        options.nilaiKontrak > 0 &&
        options.pengurangRows
      ) {
        const bruto = calcTerminBruto(options.nilaiKontrak, target, terminScheme);
        const alloc = allocatePengurangWaterfall(
          options.nilaiKontrak,
          options.pengurangRows,
          { terminStatus, terminScheme },
        );
        if ((alloc.byTarget[target] ?? 0) >= bruto) {
          continue;
        }
      }
      return target;
    }
  }

  return null;
}

export interface PengurangRowSplit {
  byTarget: Partial<Record<SpkKasbonTargetTermin, number>>;
}

export function getPengurangRowWaterfallSplit(
  nilaiKontrak: number,
  rows: SpkPengurangTerminRow[],
  rowId: number,
  terminStatus?: TerminPaymentStatus,
  terminScheme: SpkTerminSchemeParam = 'RUMAH_DEFAULT',
): PengurangRowSplit {
  const scheme = getSpkTerminScheme(terminScheme);
  const targets = getKasbonTargetSteps(scheme);
  const brutoByTarget = getTargetBrutoMap(scheme, nilaiKontrak);

  const filled: Partial<Record<SpkKasbonTargetTermin, number>> = {};
  for (const step of targets) {
    filled[step.jenis] = terminStatus?.[step.jenis] ? brutoByTarget[step.jenis] : 0;
  }

  const byTarget: Partial<Record<SpkKasbonTargetTermin, number>> = {};

  for (const row of sortPengurangRows(rows)) {
    let remaining = row.nominal;
    const isTargetRow = row.id === rowId;

    for (const step of targets) {
      const bruto = brutoByTarget[step.jenis];
      const current = filled[step.jenis] ?? 0;
      const toFill = Math.min(remaining, Math.max(0, bruto - current));

      if (toFill > 0) {
        filled[step.jenis] = current + toFill;
        remaining -= toFill;
        if (isTargetRow) {
          byTarget[step.jenis] = (byTarget[step.jenis] ?? 0) + toFill;
        }
      }
    }

    if (isTargetRow) {
      break;
    }
  }

  return { byTarget };
}

export function formatPengurangMengurangiLabel(
  split: PengurangRowSplit,
  formatCurrency: (n: number) => string,
  terminScheme: SpkTerminSchemeParam = 'RUMAH_DEFAULT',
): string {
  const entries = Object.entries(split.byTarget).filter(
    ([, nominal]) => nominal && nominal > 0,
  );
  if (entries.length === 0) return '—';
  const kasbonTargetLabels = buildSpkKasbonTargetLabel(terminScheme);
  if (entries.length === 1) {
    const [target] = entries[0]!;
    return kasbonTargetLabels[target as SpkKasbonTargetTermin] || target;
  }
  return entries
    .map(
      ([target, nominal]) =>
        `${kasbonTargetLabels[target as SpkKasbonTargetTermin] || target} (${formatCurrency(nominal!)})`,
    )
    .join(' + ');
}

export function calcTerminBruto(
  nilaiKontrak: number,
  termin: SpkKasbonTargetTermin,
  terminScheme: SpkTerminSchemeParam = 'RUMAH_DEFAULT',
): number {
  const step = getTerminStep(getSpkTerminScheme(terminScheme), termin);
  return step ? nilaiKontrak * step.kontrakFraction : 0;
}

export function allocatePengurangWaterfall(
  nilaiKontrak: number,
  rows: SpkPengurangTerminRow[],
  options?: {
    excludeId?: number;
    additionalNominal?: number;
    terminStatus?: TerminPaymentStatus;
    terminScheme?: SpkTerminSchemeParam;
  },
): PengurangWaterfallResult {
  const terminScheme = options?.terminScheme ?? 'RUMAH_DEFAULT';
  const scheme = getSpkTerminScheme(terminScheme);
  const targets = getKasbonTargetSteps(scheme);
  const brutoByTarget = getTargetBrutoMap(scheme, nilaiKontrak);

  const filled: Partial<Record<SpkKasbonTargetTermin, number>> = {};
  for (const step of targets) {
    filled[step.jenis] = options?.terminStatus?.[step.jenis] ? brutoByTarget[step.jenis] : 0;
  }

  const consume = (nominal: number) => {
    let remaining = nominal;
    for (const step of targets) {
      const bruto = brutoByTarget[step.jenis];
      const current = filled[step.jenis] ?? 0;
      const toFill = Math.min(remaining, Math.max(0, bruto - current));
      filled[step.jenis] = current + toFill;
      remaining -= toFill;
    }
    return remaining;
  };

  for (const row of sortPengurangRows(rows)) {
    if (row.id === options?.excludeId) continue;
    consume(row.nominal);
  }

  const overflow = consume(options?.additionalNominal ?? 0);
  return { byTarget: filled, overflow };
}

export function sumKasbonForTermin(
  nilaiKontrak: number,
  pembayaranList: SpkPembayaranCalcRow[],
  termin: SpkKasbonTargetTermin,
  terminScheme: SpkTerminSchemeParam = 'RUMAH_DEFAULT',
): number {
  const allocated = allocatePengurangWaterfall(
    nilaiKontrak,
    pembayaranList
      .filter((p) => isPengurangJenis(p.jenis) && !p.isMandorSendiri)
      .map((p) => ({
        id: p.id,
        jenis: p.jenis,
        nominal: p.nominal,
        mengurangiTermin: p.mengurangiTermin,
      })),
    {
      terminStatus: getTerminPaymentStatus(pembayaranList, terminScheme),
      terminScheme,
    },
  );
  return allocated.byTarget[termin] ?? 0;
}

export function sumPengurangJenisForTermin(
  nilaiKontrak: number,
  pembayaranList: SpkPembayaranCalcRow[],
  termin: SpkKasbonTargetTermin,
  jenis: 'KASBON' | 'UPAH',
  terminScheme: SpkTerminSchemeParam = 'RUMAH_DEFAULT',
): number {
  const scheme = getSpkTerminScheme(terminScheme);
  const targets = getKasbonTargetSteps(scheme);
  const brutoByTarget = getTargetBrutoMap(scheme, nilaiKontrak);
  const terminStatus = getTerminPaymentStatus(pembayaranList, terminScheme);

  const filled: Partial<Record<SpkKasbonTargetTermin, number>> = {};
  for (const step of targets) {
    filled[step.jenis] = terminStatus[step.jenis] ? brutoByTarget[step.jenis] : 0;
  }

  let total = 0;
  const consume = (nominal: number, rowJenis: 'KASBON' | 'UPAH') => {
    let remaining = nominal;
    for (const step of targets) {
      const bruto = brutoByTarget[step.jenis];
      const current = filled[step.jenis] ?? 0;
      const toFill = Math.min(remaining, Math.max(0, bruto - current));
      if (toFill > 0 && rowJenis === jenis && termin === step.jenis) total += toFill;
      filled[step.jenis] = current + toFill;
      remaining -= toFill;
    }
    return remaining;
  };

  for (const row of sortPengurangRows(
    pembayaranList
      .filter((p) => isPengurangJenis(p.jenis) && !p.isMandorSendiri)
      .map((p) => ({
        id: p.id,
        jenis: p.jenis,
        nominal: p.nominal,
        mengurangiTermin: p.mengurangiTermin,
      })),
  )) {
    if (!isPengurangJenis(row.jenis)) continue;
    consume(row.nominal, row.jenis);
  }

  return total;
}

export function getPengurangTerminCapacity(
  nilaiKontrak: number,
  rows: SpkPengurangTerminRow[],
  termin: SpkKasbonTargetTermin,
  options?: {
    excludeId?: number;
    additionalNominal?: number;
    terminStatus?: TerminPaymentStatus;
    terminScheme?: SpkTerminSchemeParam;
  },
) {
  const terminScheme = options?.terminScheme ?? 'RUMAH_DEFAULT';
  const scheme = getSpkTerminScheme(terminScheme);
  const targets = getKasbonTargetSteps(scheme);
  const brutoByTarget = getTargetBrutoMap(scheme, nilaiKontrak);
  const bruto = brutoByTarget[termin] ?? 0;

  const before = allocatePengurangWaterfall(nilaiKontrak, rows, {
    excludeId: options?.excludeId,
    terminStatus: options?.terminStatus,
    terminScheme,
  });
  const after = allocatePengurangWaterfall(nilaiKontrak, rows, {
    ...options,
    terminScheme,
  });

  const terpakai = before.byTarget[termin] ?? 0;
  const sisa = Math.max(0, bruto - terpakai);
  const additional = options?.additionalNominal ?? 0;
  const terpakaiSetelah = after.byTarget[termin] ?? 0;
  const sisaSetelah = Math.max(0, bruto - terpakaiSetelah);

  const targetIndex = targets.findIndex((step) => step.jenis === termin);
  const spillTarget =
    targetIndex >= 0 && targetIndex < targets.length - 1
      ? targets[targetIndex + 1]!.jenis
      : null;
  const spilloverKeTerminBerikutnya = spillTarget
    ? Math.max(0, (after.byTarget[spillTarget] ?? 0) - (before.byTarget[spillTarget] ?? 0))
    : 0;

  let combinedSisa = 0;
  for (let i = Math.max(0, targetIndex); i < targets.length; i++) {
    const target = targets[i]!.jenis;
    combinedSisa += Math.max(0, (brutoByTarget[target] ?? 0) - (before.byTarget[target] ?? 0));
  }

  return {
    bruto,
    terpakai,
    sisa,
    additional,
    sisaSetelah,
    spilloverKeTermin100: spilloverKeTerminBerikutnya,
    combinedSisa,
    allowed: after.overflow <= 0,
  };
}

export function canSpillPengurangToNextTermin(
  progress: number,
  termin: SpkKasbonTargetTermin,
  terminScheme: SpkTerminSchemeParam = 'RUMAH_DEFAULT',
): boolean {
  const scheme = getSpkTerminScheme(terminScheme);
  const targets = getKasbonTargetSteps(scheme);
  const targetIndex = targets.findIndex((step) => step.jenis === termin);
  if (targetIndex < 0 || targetIndex >= targets.length - 1) return false;
  const nextStep = targets[targetIndex + 1]!;
  return progress >= nextStep.minProgress;
}

export function validatePengurangTerminNominal(
  nilaiKontrak: number,
  rows: SpkPengurangTerminRow[],
  termin: SpkKasbonTargetTermin,
  additionalNominal: number,
  excludeId?: number,
  terminStatus?: TerminPaymentStatus,
  terminScheme: SpkTerminSchemeParam = 'RUMAH_DEFAULT',
  spkProgress?: number,
): { allowed: true } | { allowed: false; reason: string } {
  const cap = getPengurangTerminCapacity(nilaiKontrak, rows, termin, {
    ...(excludeId !== undefined ? { excludeId } : {}),
    additionalNominal,
    ...(terminStatus !== undefined ? { terminStatus } : {}),
    terminScheme,
  });

  const labels = buildSpkKasbonTargetLabel(terminScheme);

  if (
    spkProgress != null &&
    additionalNominal > 0 &&
    !canSpillPengurangToNextTermin(spkProgress, termin, terminScheme)
  ) {
    if (additionalNominal > cap.sisa) {
      const labelText = labels[termin] || 'termin ini';
      return {
        allowed: false,
        reason: `Total material/upah melebihi sisa plafon ${labelText} (${cap.sisa}). Progress proyek belum mencapai termin berikutnya, sehingga tidak dapat menggunakan plafon termin selanjutnya.`,
      };
    }
    return { allowed: true };
  }

  if (!cap.allowed) {
    const scheme = getSpkTerminScheme(terminScheme);
    const targets = getKasbonTargetSteps(scheme);
    const isFirstTarget = targets[0]?.jenis === termin;
    const labelText = labels[termin] || 'termin ini';

    return {
      allowed: false,
      reason: isFirstTarget
        ? `Total kasbon & upah melebihi plafon gabungan termin. Sisa tersedia: ${cap.combinedSisa}, nominal diajukan: ${additionalNominal}.`
        : `Total kasbon & upah melebihi plafon ${labelText}. Plafon termin: ${cap.bruto}, sudah terpakai: ${cap.terpakai}, sisa: ${cap.sisa}, nominal diajukan: ${additionalNominal}.`,
    };
  }

  return { allowed: true };
}

export function calcSpkPembayaranNominal(
  jenis: SpkPembayaranJenis,
  spk: SpkNominalInput,
  pembayaranList: SpkPembayaranCalcRow[] = [],
  terminScheme: SpkTerminSchemeParam = 'RUMAH_DEFAULT',
): number {
  const kontrak = spk.nilaiKontrak;
  const scheme = getSpkTerminScheme(terminScheme);
  const step = getTerminStep(scheme, jenis as SpkTerminPembayaranJenis);
  if (!step) return 0;

  if (step.jenis === 'RETENSI') {
    return Math.max(0, kontrak * step.kontrakFraction);
  }

  const kasbon = sumKasbonForTermin(
    kontrak,
    pembayaranList,
    step.jenis as SpkKasbonTargetTermin,
    terminScheme,
  );
  const bruto = kontrak * step.kontrakFraction;
  return Math.max(0, bruto - kasbon);
}

export function getMinProgressForJenis(
  jenis: SpkPembayaranJenis,
  terminScheme: SpkTerminSchemeParam = 'RUMAH_DEFAULT',
): number {
  const step = getTerminStep(
    getSpkTerminScheme(terminScheme),
    jenis as SpkTerminPembayaranJenis,
  );
  return step?.minProgress ?? 100;
}

export function getPrerequisiteJenis(
  jenis: SpkPembayaranJenis,
  terminScheme: SpkTerminSchemeParam = 'RUMAH_DEFAULT',
): SpkTerminPembayaranJenis | null {
  return getPrerequisiteTerminJenis(
    getSpkTerminScheme(terminScheme),
    jenis as SpkTerminPembayaranJenis,
  );
}

export interface SpkPembayaranStatusRow {
  id?: number;
  jenis: SpkPembayaranJenis;
  status: SpkPembayaranStatus;
  nominal?: number;
  mengurangiTermin?: SpkKasbonTargetTermin | null;
  isMandorSendiri?: boolean | null;
}

export interface CanRequestKasbonResult {
  allowed: boolean;
  reason?: string;
  targetTermin?: SpkKasbonTargetTermin;
  sisaPengurang?: number;
  brutoTermin?: number;
  terpakai?: number;
}

export function canRequestKasbon(
  pembayaranList: SpkPembayaranStatusRow[],
  nilaiKontrak?: number,
  terminScheme: SpkTerminSchemeParam = 'RUMAH_DEFAULT',
): CanRequestKasbonResult {
  const calcRows = toCalcRowsFromStatus(pembayaranList);
  const pengurangRowsForTarget: SpkPengurangTerminRow[] = pembayaranList
    .filter((p) => p.status !== 'DRAFT' && !p.isMandorSendiri)
    .map((p) => ({
      id: p.id,
      jenis: p.jenis,
      nominal: p.nominal ?? 0,
      mengurangiTermin: p.mengurangiTermin,
    }));
  const target = getKasbonTargetTermin(calcRows, {
    pengurangRows: pengurangRowsForTarget,
    terminScheme,
    ...(nilaiKontrak != null && nilaiKontrak > 0 ? { nilaiKontrak } : {}),
  });

  if (!target) {
    const scheme = getSpkTerminScheme(terminScheme);
    const lastTarget = getKasbonTargetSteps(scheme).at(-1);
    return {
      allowed: false,
      reason: lastTarget
        ? `Kasbon/upah tidak dapat diajukan: semua termin (${lastTarget.kasbonTargetLabel || lastTarget.label}) sudah dibayar.`
        : 'Kasbon/upah tidak dapat diajukan: semua termin sudah dibayar.',
    };
  }

  if (nilaiKontrak != null && nilaiKontrak > 0) {
    const cap = getPengurangTerminCapacity(nilaiKontrak, pengurangRowsForTarget, target, {
      terminStatus: getTerminPaymentStatus(calcRows, terminScheme),
      terminScheme,
    });
    const labels = buildSpkKasbonTargetLabel(terminScheme);
    const targets = getKasbonTargetSteps(getSpkTerminScheme(terminScheme));
    const isFirstTarget = targets[0]?.jenis === target;
    const sisaPengurang = isFirstTarget ? cap.combinedSisa : cap.sisa;
    if (sisaPengurang <= 0) {
      const labelText = labels[target] || 'termin ini';
      return {
        allowed: false,
        reason: `Plafon ${labelText} untuk kasbon & upah sudah terpakai penuh.`,
      };
    }
    return {
      allowed: true,
      targetTermin: target,
      sisaPengurang,
      brutoTermin: cap.bruto,
      terpakai: cap.terpakai,
    };
  }

  return { allowed: true, targetTermin: target, sisaPengurang: 0, brutoTermin: 0, terpakai: 0 };
}

function toCalcRowsFromStatus(
  pembayaranList: SpkPembayaranStatusRow[],
): SpkPembayaranCalcRow[] {
  return pembayaranList
    .filter((p) => p.status !== 'DRAFT' && !p.isMandorSendiri)
    .map((p) => ({
      id: p.id,
      jenis: p.jenis,
      status: p.status,
      nominal: p.nominal ?? 0,
      mengurangiTermin: p.mengurangiTermin,
      isMandorSendiri: p.isMandorSendiri ?? false,
    }));
}

/** Termin sudah dibayar finance, atau nominal Rp 0 karena lunas via kasbon/upah. */
export function isTerminFulfilled(
  jenis: SpkTerminPembayaranJenis,
  spk: SpkNominalInput,
  pembayaranList: SpkPembayaranStatusRow[],
  terminScheme: SpkTerminSchemeParam = 'RUMAH_DEFAULT',
): boolean {
  if (
    pembayaranList.some(
      (p) => p.jenis === jenis && p.status === 'SUDAH_DIBAYAR' && !p.isMandorSendiri,
    )
  ) {
    return true;
  }
  if (pembayaranList.some((p) => p.jenis === jenis && !p.isMandorSendiri)) {
    return false;
  }
  const nominal = calcSpkPembayaranNominal(
    jenis,
    spk,
    toCalcRowsFromStatus(pembayaranList),
    terminScheme,
  );
  return nominal <= 0;
}

export function canRequestSpkPembayaran(
  jenis: SpkPembayaranJenis,
  spk: SpkNominalInput & { progress: number },
  pembayaranList: SpkPembayaranStatusRow[],
  terminScheme: SpkTerminSchemeParam = 'RUMAH_DEFAULT',
): { allowed: boolean; reason?: string; nominal: number } {
  const labels = buildSpkPembayaranJenisLabel(terminScheme);
  const calcRows = toCalcRowsFromStatus(pembayaranList);

  if (jenis === 'KASBON' || jenis === 'UPAH') {
    const check = canRequestKasbon(pembayaranList, spk.nilaiKontrak, terminScheme);
    return {
      allowed: check.allowed,
      reason: check.allowed ? undefined : check.reason,
      nominal: 0,
    };
  }

  const nominal = calcSpkPembayaranNominal(jenis, spk, calcRows, terminScheme);

  if (pembayaranList.some((p) => p.jenis === jenis && !p.isMandorSendiri)) {
    return { allowed: false, reason: 'Pengajuan termin ini sudah ada.', nominal };
  }

  if (nominal <= 0) {
    return {
      allowed: false,
      reason: 'Nominal termin Rp 0 — sudah lunas melalui pengurangan kasbon.',
      nominal,
    };
  }

  if (spk.progress < getMinProgressForJenis(jenis, terminScheme)) {
    return {
      allowed: false,
      reason: `Progress SPK minimal ${getMinProgressForJenis(jenis, terminScheme)}%.`,
      nominal,
    };
  }

  const prereq = getPrerequisiteJenis(jenis, terminScheme);
  if (
    prereq &&
    !isTerminFulfilled(prereq as SpkTerminPembayaranJenis, spk, pembayaranList, terminScheme)
  ) {
    const prereqLabel = labels[prereq as SpkTerminPembayaranJenis] || 'sebelumnya';
    return {
      allowed: false,
      reason: `Harus menunggu pembayaran ${prereqLabel} oleh finance.`,
      nominal,
    };
  }

  return { allowed: true, nominal };
}

export {
  getSpkTerminScheme,
  getSpkTerminJenisOrder,
  getKasbonTargetSteps,
  buildSpkPembayaranJenisLabel,
  buildSpkKasbonTargetLabel,
  resolveSpkTerminScheme,
  validateCustomTerminConfig,
  parseCustomTerminSteps,
} from './spkTerminScheme';
