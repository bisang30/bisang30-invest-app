export interface CollectionSyncMeta {
  updatedAt: number;
  count: number;
  latestDate: string | null;
}

export interface CollectionComparison {
  colName: string;
  label: string;
  localKey: string;
  localItems: any[];
  localMeta: CollectionSyncMeta;
  cloudItems: any[] | null;
  cloudMeta: CollectionSyncMeta;
  cloudDocExists: boolean;
  readFailed: boolean;
  readError?: string;
  action: 'noop' | 'apply_cloud' | 'upload_local' | 'conflict' | 'error';
  conflictReason?: string;
}

export interface SyncConflictSummary {
  comparisons: CollectionComparison[];
  conflictingCollections: CollectionComparison[];
  safeApplyCloudCollections: CollectionComparison[];
  safeUploadLocalCollections: CollectionComparison[];
  cloudSettings: Record<string, any> | null;
}

export const COLLECTION_LABELS: Record<string, string> = {
  brokers: '증권사',
  accounts: '증권계좌',
  bankAccounts: '은행계좌',
  stocks: '종목 목록',
  trades: '매매기록',
  transactions: '입출금/배당',
  goals: '투자 목표',
  monthlyValues: '월말 결산',
  historicalGains: '초기 확정손익',
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}/;

export function extractLatestDate(items: any[]): string | null {
  if (!Array.isArray(items) || items.length === 0) return null;
  let maxDate: string | null = null;
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item.date || item.creationDate || item.targetDate;
    if (typeof candidate === 'string' && DATE_PATTERN.test(candidate)) {
      const dateOnly = candidate.slice(0, 10);
      if (!maxDate || dateOnly > maxDate) {
        maxDate = dateOnly;
      }
    }
  }
  return maxDate;
}

export function getLocalMetaKey(localKey: string): string {
  return `local_sync_meta_${localKey}`;
}

export function getLocalCollectionMeta(localKey: string, items: any[]): CollectionSyncMeta {
  const count = Array.isArray(items) ? items.length : 0;
  const latestDate = extractLatestDate(items);
  let updatedAt = 0;

  try {
    const raw = localStorage.getItem(getLocalMetaKey(localKey));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.updatedAt === 'number' && !isNaN(parsed.updatedAt)) {
        updatedAt = parsed.updatedAt;
      }
    }
  } catch {
    // ignore malformed meta
  }

  return { updatedAt, count, latestDate };
}

export function setLocalCollectionMeta(
  localKey: string,
  items: any[],
  updatedAt: number = Date.now()
): void {
  try {
    const meta: CollectionSyncMeta = {
      updatedAt,
      count: Array.isArray(items) ? items.length : 0,
      latestDate: extractLatestDate(items),
    };
    localStorage.setItem(getLocalMetaKey(localKey), JSON.stringify(meta));
  } catch (e) {
    console.warn(`[SyncMeta] Failed to save meta for ${localKey}:`, e);
  }
}

export function getUtf8ByteSize(str: string): number {
  try {
    return new Blob([str]).size;
  } catch {
    return str.length * 2;
  }
}

export function formatSyncTimestamp(ts: number): string {
  if (!ts || ts <= 0) return '기록 없음';
  try {
    const d = new Date(ts);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
  } catch {
    return '기록 없음';
  }
}

/**
 * Evaluates whether applying cloud data over local data (or vice versa) is safe or has a conflict.
 */
export function evaluateCollectionAction(params: {
  colName: string;
  localKey: string;
  localItems: any[];
  cloudItems: any[] | null;
  cloudUpdatedAt: number;
  cloudLatestDate: string | null;
  cloudDocExists: boolean;
  readFailed: boolean;
  readError?: string;
}): Omit<CollectionComparison, 'label'> {
  const {
    colName,
    localKey,
    localItems,
    cloudItems,
    cloudUpdatedAt,
    cloudLatestDate,
    cloudDocExists,
    readFailed,
    readError,
  } = params;

  const localMeta = getLocalCollectionMeta(localKey, localItems);
  const resolvedCloudItems = Array.isArray(cloudItems) ? cloudItems : [];
  const resolvedCloudLatestDate = cloudLatestDate || extractLatestDate(resolvedCloudItems);
  const cloudMeta: CollectionSyncMeta = {
    updatedAt: cloudUpdatedAt || 0,
    count: resolvedCloudItems.length,
    latestDate: resolvedCloudLatestDate,
  };

  if (readFailed) {
    return {
      colName,
      localKey,
      localItems,
      localMeta,
      cloudItems: null,
      cloudMeta,
      cloudDocExists,
      readFailed: true,
      readError,
      action: 'error',
    };
  }

  // Both empty
  if (localItems.length === 0 && resolvedCloudItems.length === 0) {
    return {
      colName,
      localKey,
      localItems,
      localMeta,
      cloudItems: resolvedCloudItems,
      cloudMeta,
      cloudDocExists,
      readFailed: false,
      action: 'noop',
    };
  }

  // Local empty, Cloud has data -> safe to apply cloud
  if (localItems.length === 0 && resolvedCloudItems.length > 0) {
    return {
      colName,
      localKey,
      localItems,
      localMeta,
      cloudItems: resolvedCloudItems,
      cloudMeta,
      cloudDocExists,
      readFailed: false,
      action: 'apply_cloud',
    };
  }

  // Local has data, Cloud is empty
  if (localItems.length > 0 && resolvedCloudItems.length === 0) {
    // If cloud doc doesn't exist yet (e.g. guest user linking Google account for the first time), upload local safely.
    if (!cloudDocExists) {
      return {
        colName,
        localKey,
        localItems,
        localMeta,
        cloudItems: resolvedCloudItems,
        cloudMeta,
        cloudDocExists,
        readFailed: false,
        action: 'upload_local',
      };
    }

    // Cloud doc explicitly exists as empty array: conflict so we never wipe local unexpectedly
    return {
      colName,
      localKey,
      localItems,
      localMeta,
      cloudItems: resolvedCloudItems,
      cloudMeta,
      cloudDocExists,
      readFailed: false,
      action: 'conflict',
      conflictReason: '클라우드 데이터가 비어 있으나 현재 기기에 데이터가 남아 있습니다.',
    };
  }

  // Both have items: check if identical
  if (JSON.stringify(localItems) === JSON.stringify(resolvedCloudItems)) {
    return {
      colName,
      localKey,
      localItems,
      localMeta,
      cloudItems: resolvedCloudItems,
      cloudMeta,
      cloudDocExists,
      readFailed: false,
      action: 'noop',
    };
  }

  // Both have items and they differ!
  const localTs = localMeta.updatedAt;
  const cloudTs = cloudMeta.updatedAt;
  const localDate = localMeta.latestDate;
  const cloudDate = cloudMeta.latestDate;

  const localHasNewerDate = Boolean(localDate && (!cloudDate || localDate > cloudDate));
  const cloudHasNewerOrEqualDate = !localDate || Boolean(cloudDate && cloudDate >= localDate);
  const localHasMoreItems = localItems.length > resolvedCloudItems.length;
  const itemDiff = localItems.length - resolvedCloudItems.length;

  // Case 1: Cloud has a strictly newer timestamp (by > 5s), and local does NOT have newer dates or noticeably more items
  const cloudStrictlyNewerByTs = cloudTs > 0 && localTs > 0 && cloudTs > localTs + 5000;
  const cloudHasTsWhenLocalHasNone = cloudTs > 0 && localTs === 0;

  const cloudIsSafelyNewer =
    (cloudStrictlyNewerByTs &&
      cloudHasNewerOrEqualDate &&
      (resolvedCloudItems.length >= localItems.length || itemDiff <= 2)) ||
    (cloudHasTsWhenLocalHasNone &&
      cloudHasNewerOrEqualDate &&
      resolvedCloudItems.length >= localItems.length);

  if (cloudIsSafelyNewer) {
    return {
      colName,
      localKey,
      localItems,
      localMeta,
      cloudItems: resolvedCloudItems,
      cloudMeta,
      cloudDocExists,
      readFailed: false,
      action: 'apply_cloud',
    };
  }

  // Case 2: Determine conflict reason clearly for user
  const reasons: string[] = [];
  if (localHasNewerDate) {
    reasons.push(`로컬 최근일(${localDate})이 클라우드(${cloudDate || '없음'})보다 최신입니다`);
  }
  if (localHasMoreItems) {
    reasons.push(`로컬 데이터(${localItems.length}건)가 클라우드(${resolvedCloudItems.length}건)보다 많습니다`);
  }
  if (localTs > 0 && (cloudTs === 0 || localTs > cloudTs + 5000)) {
    reasons.push('로컬 수정 시각이 클라우드보다 더 최신입니다');
  }
  if (reasons.length === 0) {
    reasons.push('로컬과 클라우드의 데이터 내용이 서로 다릅니다');
  }

  return {
    colName,
    localKey,
    localItems,
    localMeta,
    cloudItems: resolvedCloudItems,
    cloudMeta,
    cloudDocExists,
    readFailed: false,
    action: 'conflict',
    conflictReason: reasons.join(', '),
  };
}
