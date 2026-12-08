import { redisKey, withRedis } from "@/lib/redis/client";
import type {
  CharacterDetail,
  CharacterPageResult,
  CharacterQueryParams,
} from "@/lib/characters/queries";

const CACHE_TTL_SECONDS = 60;

async function getBrowseGeneration(): Promise<string> {
  const genKey = redisKey("chars", "gen");
  const res = await withRedis((c) => c.get(genKey));
  return res.ok && res.value ? res.value : "1";
}

export async function buildBrowseCacheKey(
  params: CharacterQueryParams
): Promise<string> {
  const gen = await getBrowseGeneration();
  const matureFlag = params.adultMode ? "mature:1" : "mature:0";
  const genres = [...(params.genres ?? [])].sort().join(",");
  const sort = params.sort ?? "popular";
  const search = (params.search ?? "").trim().toLowerCase();
  const cursor = params.cursor ?? "";
  const limit = params.limit ?? 8;

  return redisKey(
    "browse",
    `g${gen}`,
    matureFlag,
    `s:${sort}`,
    `l:${limit}`,
    `gr:${genres}`,
    `q:${search}`,
    `c:${cursor}`
  );
}

export function buildDetailCacheKey(
  characterId: string,
  canViewMature: boolean
): string {
  return redisKey(
    "char_detail",
    canViewMature ? "mature:1" : "mature:0",
    characterId
  );
}

export async function getCachedBrowse(
  params: CharacterQueryParams
): Promise<CharacterPageResult | null> {
  const key = await buildBrowseCacheKey(params);
  const res = await withRedis((c) => c.get(key));
  if (!res.ok || !res.value) return null;
  try {
    return JSON.parse(res.value) as CharacterPageResult;
  } catch {
    return null;
  }
}

export async function setCachedBrowse(
  params: CharacterQueryParams,
  value: CharacterPageResult
): Promise<void> {
  const key = await buildBrowseCacheKey(params);
  await withRedis((c) =>
    c.set(key, JSON.stringify(value), "EX", CACHE_TTL_SECONDS)
  );
}

export async function getCachedCharacterDetail(
  characterId: string,
  canViewMature: boolean
): Promise<CharacterDetail | null> {
  const key = buildDetailCacheKey(characterId, canViewMature);
  const res = await withRedis((c) => c.get(key));
  if (!res.ok || !res.value) return null;
  try {
    return JSON.parse(res.value) as CharacterDetail;
  } catch {
    return null;
  }
}

export async function setCachedCharacterDetail(
  characterId: string,
  canViewMature: boolean,
  value: CharacterDetail
): Promise<void> {
  const key = buildDetailCacheKey(characterId, canViewMature);
  await withRedis((c) =>
    c.set(key, JSON.stringify(value), "EX", CACHE_TTL_SECONDS)
  );
}

export async function invalidateCharacterCache(
  characterId?: string
): Promise<void> {
  await withRedis(async (c) => {
    await c.incr(redisKey("chars", "gen"));
    if (characterId) {
      await c.del(
        buildDetailCacheKey(characterId, false),
        buildDetailCacheKey(characterId, true)
      );
    }
  });
}
