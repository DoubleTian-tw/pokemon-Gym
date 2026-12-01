import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const ROOT_DIR = fileURLToPath(new URL("../", import.meta.url));
const OUTPUT_PATH = join(ROOT_DIR, "src/data/pokemon-roster.json");
const TEMP_PATH = `${OUTPUT_PATH}.tmp`;
const GYM_META_OUTPUT_PATH = join(ROOT_DIR, "src/data/gym-meta.json");
const GYM_META_TEMP_PATH = `${GYM_META_OUTPUT_PATH}.tmp`;

const PVPOKE_URL =
  process.env.PVPOKE_POKEMON_URL ||
  "https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/gamemaster/pokemon.json";
const POKEAPI_GRAPHQL_URL =
  process.env.POKEAPI_GRAPHQL_URL || "https://graphql.pokeapi.co/v1beta2";
const GO_HUB_DEFENDERS_URL =
  process.env.GO_HUB_DEFENDERS_URL ||
  "https://db.pokemongohub.net/best/gym-defenders";
const GO_HUB_ATTACKERS_URL =
  process.env.GO_HUB_ATTACKERS_URL ||
  "https://db.pokemongohub.net/best/raid-attackers";

const REQUEST_TIMEOUT_MS = 30_000;
const CPM_50 = 0.84029999;
const MIN_COMMON_DEFENDERS = 30;
const MIN_POPULAR_ATTACKERS = 60;
const MAX_COMMON_DEFENDERS = 50;
const MAX_POPULAR_ATTACKERS = 100;

const VALID_TYPES = new Set([
  "normal",
  "fighting",
  "flying",
  "poison",
  "ground",
  "rock",
  "bug",
  "ghost",
  "steel",
  "fire",
  "water",
  "grass",
  "electric",
  "psychic",
  "ice",
  "dragon",
  "dark",
  "fairy",
]);

const FORM_ORDER = {
  normal: 0,
  alolan: 1,
  galarian: 2,
  hisuian: 3,
  paldean: 4,
  special: 5,
  mega: 6,
  primal: 7,
  shadow: 8,
};

const FORM_ZH_PREFIX = {
  normal: "",
  alolan: "阿羅拉",
  galarian: "伽勒爾",
  hisuian: "洗翠",
  paldean: "帕底亞",
};

const FORM_POKEAPI_SUFFIX = {
  alolan: "-alola",
  galarian: "-galar",
  hisuian: "-hisui",
  paldean: "-paldea",
};

const SPECIAL_FORM_META = {
  dialga_origin: {
    pokeApiSlug: "dialga-origin",
    zhName: "帝牙盧卡（起源形態）",
  },
  palkia_origin: {
    pokeApiSlug: "palkia-origin",
    zhName: "帕路奇亞（起源形態）",
  },
  giratina_origin: {
    pokeApiSlug: "giratina-origin",
    zhName: "騎拉帝納（起源形態）",
  },
  shaymin_sky: {
    pokeApiSlug: "shaymin-sky",
    zhName: "謝米（天空形態）",
  },
  tornadus_therian: {
    pokeApiSlug: "tornadus-therian",
    zhName: "龍捲雲（靈獸形態）",
  },
  thundurus_therian: {
    pokeApiSlug: "thundurus-therian",
    zhName: "雷電雲（靈獸形態）",
  },
  landorus_therian: {
    pokeApiSlug: "landorus-therian",
    zhName: "土地雲（靈獸形態）",
  },
  enamorus_therian: {
    pokeApiSlug: "enamorus-therian",
    zhName: "眷戀雲（靈獸形態）",
  },
  kyurem_black: {
    pokeApiSlug: "kyurem-black",
    zhName: "闇黑酋雷姆",
  },
  kyurem_white: {
    pokeApiSlug: "kyurem-white",
    zhName: "焰白酋雷姆",
  },
  keldeo_resolute: {
    pokeApiSlug: "keldeo-resolute",
    zhName: "凱路迪歐（覺悟的樣子）",
  },
  zygarde_complete: {
    pokeApiSlug: "zygarde-complete",
    zhName: "基格爾德（完全體形態）",
  },
  hoopa_unbound: {
    pokeApiSlug: "hoopa-unbound",
    zhName: "解放胡帕",
  },
  necrozma_dawn_wings: {
    pokeApiSlug: "necrozma-dawn",
    zhName: "奈克洛茲瑪（拂曉之翼）",
  },
  necrozma_dusk_mane: {
    pokeApiSlug: "necrozma-dusk",
    zhName: "奈克洛茲瑪（黃昏之鬃）",
  },
  zacian_crowned_sword: {
    pokeApiSlug: "zacian-crowned",
    zhName: "蒼響（劍之王）",
  },
  zamazenta_crowned_shield: {
    pokeApiSlug: "zamazenta-crowned",
    zhName: "藏瑪然特（盾之王）",
  },
  urshifu_rapid_strike: {
    pokeApiSlug: "urshifu-rapid-strike",
    zhName: "武道熊師（連擊流）",
  },
};

const GYM_DEFENDER_WHITELIST = new Set(["meltan", "melmetal"]);

// 一般型態不再進化、僅限地區型態有後續進化的物種（物種層級 evolves_from_species_id 會標記存在後代，須為 normal 型態覆寫為 true）
const NORMAL_FORM_FINAL_OVERRIDES = new Set([
  "farfetchd",
  "mr_mime",
  "corsola",
  "linoone",
  "qwilfish",
]);

const PALDEAN_TAUROS_OVERRIDES = {
  tauros_combat: {
    pokeApiSlug: "tauros-paldea-combat-breed",
    zhName: "帕底亞肯泰羅（鬥戰種）",
  },
  tauros_blaze: {
    pokeApiSlug: "tauros-paldea-blaze-breed",
    zhName: "帕底亞肯泰羅（火熾種）",
  },
  tauros_aqua: {
    pokeApiSlug: "tauros-paldea-aqua-breed",
    zhName: "帕底亞肯泰羅（水瀾種）",
  },
  tauros_paldean_combat: {
    pokeApiSlug: "tauros-paldea-combat-breed",
    zhName: "帕底亞肯泰羅（鬥戰種）",
  },
  tauros_paldean_blaze: {
    pokeApiSlug: "tauros-paldea-blaze-breed",
    zhName: "帕底亞肯泰羅（火熾種）",
  },
  tauros_paldean_aqua: {
    pokeApiSlug: "tauros-paldea-aqua-breed",
    zhName: "帕底亞肯泰羅（水瀾種）",
  },
};

// pvpoke speciesId 與 PokéAPI default slug 命名差異對照（僅在自動比對不唯一時輔助）
const CANONICAL_NORMAL_SUFFIXES = new Set([
  "altered",
  "normal",
  "ordinary",
  "aria",
  "incarnate",
  "land",
  "standard",
  "overcast",
  "plant",
  "average",
  "baile",
  "midday",
  "solo",
  "red_striped",
  "shield",
  "amped",
  "ice",
  "full_belly",
  "hero",
  "single_strike",
  "male",
  "family_of_four",
  "two_segment",
  "curly",
  "disguised",
  "50",
]);

const POKEAPI_QUERY = `
  query SyncPokemonRoster {
    species: pokemonspecies(order_by: { id: asc }) {
      id
      name
      is_legendary
      is_mythical
      evolves_from_species_id
      names: pokemonspeciesnames(where: { language_id: { _eq: 4 } }) {
        name
      }
    }
    pokemon: pokemon(
      where: {
        _or: [
          { is_default: { _eq: true } }
          { name: { _ilike: "%-alola%" } }
          { name: { _ilike: "%-galar%" } }
          { name: { _ilike: "%-hisui%" } }
          { name: { _ilike: "%-paldea%" } }
          { name: { _ilike: "%-mega%" } }
          { name: { _ilike: "%-primal%" } }
          { name: { _ilike: "%-origin%" } }
          { name: { _ilike: "%-therian%" } }
          {
            name: {
              _in: [
                "kyurem-black"
                "kyurem-white"
                "necrozma-dawn"
                "necrozma-dusk"
                "zacian-crowned"
                "zamazenta-crowned"
                "keldeo-resolute"
                "hoopa-unbound"
                "shaymin-sky"
                "zygarde-complete"
                "urshifu-rapid-strike"
              ]
            }
          }
        ]
      }
      order_by: { id: asc }
    ) {
      id
      name
      pokemon_species_id
      is_default
      sprites: pokemonsprites {
        artwork: sprites(path: "other.official-artwork.front_default")
        home: sprites(path: "other.home.front_default")
      }
    }
  }
`;

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(
      `HTTP ${response.status} ${response.statusText} from ${url}`,
    );
  }
  return response.json();
}

async function fetchText(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(
      `HTTP ${response.status} ${response.statusText} from ${url}`,
    );
  }
  return response.text();
}

async function readExistingGymMeta() {
  try {
    const raw = await readFile(GYM_META_OUTPUT_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      Array.isArray(parsed.commonDefenderIds) &&
      Array.isArray(parsed.popularAttackerIds) &&
      parsed.commonDefenderIds.every(
        (id) => typeof id === "string" && id.length > 0,
      ) &&
      parsed.popularAttackerIds.every(
        (id) => typeof id === "string" && id.length > 0,
      )
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

async function writeAtomicFile(outputPath, tempPath, content) {
  await mkdir(dirname(outputPath), { recursive: true });
  try {
    await writeFile(tempPath, content, "utf8");
    await rename(tempPath, outputPath);
  } catch (err) {
    await rm(tempPath, { force: true });
    throw err;
  }
}

function extractGoHubSlugs(html) {
  const seen = new Set();
  const slugs = [];
  for (const match of html.matchAll(/href="\/pokemon\/([^"?#]+)"/g)) {
    const slug = match[1]?.trim();
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    slugs.push(slug);
  }
  return slugs;
}

function normalizeGoHubToken(rawToken) {
  const lower = rawToken.toLowerCase().replace(/-/g, "_");
  if (lower === "alola") return "alolan";
  if (lower === "galar") return "galarian";
  if (lower === "hisui") return "hisuian";
  if (lower === "paldea") return "paldean";
  return lower;
}

function mapGoHubSlugToSpeciesId(slug, releasedByDex, canonicalNormalByDex) {
  const dashIdx = slug.indexOf("-");
  const dexStr = dashIdx === -1 ? slug : slug.slice(0, dashIdx);
  const rawForm = dashIdx === -1 ? "" : slug.slice(dashIdx + 1);
  const dexId = Number(dexStr);
  if (!Number.isInteger(dexId) || dexId <= 0) return null;

  const entries = releasedByDex.get(dexId);
  if (!entries || entries.length === 0) return null;

  const isShadow = /(?:^|_)Shadow$/i.test(rawForm);
  const baseRaw = rawForm.replace(/(?:^|_)Shadow$/i, "").replace(/_Form$/i, "");
  const formToken = baseRaw ? normalizeGoHubToken(baseRaw) : "";

  const pool = entries.filter((entry) => {
    const entryIsShadow = Boolean(
      entry.tags?.includes("shadow") || entry.speciesId.endsWith("_shadow"),
    );
    return entryIsShadow === isShadow;
  });
  if (pool.length === 0) return null;

  if (!formToken) {
    const canonicalNormal = canonicalNormalByDex.get(dexId);
    if (!isShadow) {
      return canonicalNormal ?? null;
    }
    if (canonicalNormal) {
      const shadowMatch = pool.find(
        (entry) => entry.speciesId === `${canonicalNormal}_shadow`,
      );
      if (shadowMatch) return shadowMatch.speciesId;
    }
    const nonRegional = pool.filter(
      (entry) =>
        !entry.tags?.some((tag) =>
          [
            "mega",
            "primal",
            "alolan",
            "galarian",
            "hisuian",
            "paldean",
          ].includes(tag),
        ) &&
        !/_(mega|primal|alolan|galarian|hisuian|paldean)/.test(entry.speciesId),
    );
    nonRegional.sort((a, b) => a.speciesId.length - b.speciesId.length);
    return nonRegional[0]?.speciesId ?? null;
  }

  const formNoUnderscore = formToken.replace(/_/g, "");
  const candidates = pool.filter((entry) => {
    const baseId = isShadow
      ? entry.speciesId.replace(/_shadow$/, "")
      : entry.speciesId;
    return (
      baseId.endsWith(`_${formToken}`) ||
      baseId.replace(/_/g, "").endsWith(formNoUnderscore)
    );
  });
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => a.speciesId.length - b.speciesId.length);
  return candidates[0].speciesId;
}

function mapGoHubList(
  slugs,
  releasedByDex,
  canonicalNormalByDex,
  warnings,
  label,
) {
  const seen = new Set();
  const ids = [];
  for (const slug of slugs) {
    const speciesId = mapGoHubSlugToSpeciesId(
      slug,
      releasedByDex,
      canonicalNormalByDex,
    );
    if (!speciesId) {
      warnings.push(`[GO Hub 映射略過:${label}] 無法對應釋出條目 ${slug}`);
      continue;
    }
    if (seen.has(speciesId)) continue;
    seen.add(speciesId);
    ids.push(speciesId);
  }
  return ids;
}

function buildOfficialArtworkUrl(dexId) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dexId}.png`;
}

function resolveSpriteUrl(pokeApiPokemon, dexId, id, warnings) {
  const spriteRow = pokeApiPokemon?.sprites?.[0];
  const officialArtwork = spriteRow?.artwork;
  if (typeof officialArtwork === "string" && officialArtwork.length > 0) {
    return officialArtwork;
  }

  const homeSprite = spriteRow?.home;
  if (typeof homeSprite === "string" && homeSprite.length > 0) {
    warnings.push(
      `[圖資降級: home] ${id} (dex ${dexId}) 缺少 official-artwork，改用 home.front_default`,
    );
    return homeSprite;
  }

  const fallbackUrl = buildOfficialArtworkUrl(dexId);
  warnings.push(
    `[圖資降級: 原種 dexId] ${id} (dex ${dexId}) 缺少形態圖資，改用原種 official-artwork (${fallbackUrl})`,
  );
  return fallbackUrl;
}

function detectRegionalForm(entry) {
  const id = entry.speciesId;
  const tags = Array.isArray(entry.tags) ? entry.tags : [];

  if (tags.includes("alolan") || /_alolan(?:_|$)/.test(id)) return "alolan";
  if (tags.includes("galarian") || /_galarian(?:_|$)/.test(id))
    return "galarian";
  if (tags.includes("hisuian") || /_hisuian(?:_|$)/.test(id)) return "hisuian";
  if (tags.includes("paldean") || /_paldean(?:_|$)/.test(id)) return "paldean";
  return "normal";
}

function detectForm(entry) {
  const id = entry.speciesId;
  const tags = Array.isArray(entry.tags) ? entry.tags : [];

  if (tags.includes("shadow") || /_shadow$/.test(id)) return "shadow";
  if (tags.includes("primal") || /_primal$/.test(id)) return "primal";
  if (tags.includes("mega") || /_mega(?:_[a-z])?$/.test(id)) return "mega";
  if (id in SPECIAL_FORM_META) return "special";
  return detectRegionalForm(entry);
}

function isBaseExcludedEntry(entry) {
  const id = entry.speciesId;
  const tags = Array.isArray(entry.tags) ? entry.tags : [];

  if (entry.released !== true) return true;
  if (tags.includes("duplicate")) return true;
  if (/(_xs|_xl|_apex|_armored)$/.test(id)) return true;
  // 排除裝扮、周年與活動特殊型態（僅比對底線後綴，避免誤傷原種名稱）
  if (
    /_(costume|holiday|halloween|fashion|anniversary|celebration|pop_star|rock_star|libre|phd|flying|belle|wizard|safari|detective|party|horizons|kariyushi|5th_anniversary)(?:_|$)/.test(
      id,
    )
  ) {
    return true;
  }
  return false;
}

function normalizeSlug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function computeLv50MaxCp(baseStats) {
  const atk = Number(baseStats?.atk);
  const def = Number(baseStats?.def);
  const hp = Number(baseStats?.hp);
  if (!Number.isFinite(atk) || !Number.isFinite(def) || !Number.isFinite(hp)) {
    throw new Error(`Invalid baseStats: ${JSON.stringify(baseStats)}`);
  }
  const raw =
    ((atk + 15) * Math.sqrt(def + 15) * Math.sqrt(hp + 15) * CPM_50 * CPM_50) /
    10;
  return Math.max(10, Math.floor(raw));
}

function normalizeTypes(rawTypes, speciesId) {
  if (!Array.isArray(rawTypes)) {
    throw new Error(`Missing types array on ${speciesId}`);
  }
  const filtered = rawTypes
    .filter((t) => typeof t === "string" && t !== "none")
    .map((t) => t.toLowerCase());

  if (filtered.length < 1 || filtered.length > 2) {
    throw new Error(
      `Expected 1-2 types for ${speciesId}, got: ${JSON.stringify(rawTypes)}`,
    );
  }
  for (const typeId of filtered) {
    if (!VALID_TYPES.has(typeId)) {
      throw new Error(`Invalid type "${typeId}" on ${speciesId}`);
    }
  }
  return filtered;
}

function selectCanonicalEntryForGroup(entries, form, speciesInfo) {
  if (entries.length === 1) {
    const single = entries[0];
    // 若單一候選帶有明顯非基礎型態後綴（例如僅釋出非基礎型態的特殊情況），仍做基本檢查
    if (form === "normal") return single;
    if (
      form === "galarian" &&
      single.speciesId.includes("_zen") &&
      !single.speciesId.includes("_standard")
    ) {
      return null;
    }
    return single;
  }

  const speciesNorm = normalizeSlug(speciesInfo.name);
  const defaultNorm = speciesInfo.defaultPokemon
    ? normalizeSlug(speciesInfo.defaultPokemon.name)
    : "";

  const scored = entries.map((entry) => {
    const id = entry.speciesId;
    const idNorm = normalizeSlug(id);
    let score = 0;

    if (form === "normal") {
      if (idNorm === defaultNorm) score += 100;
      if (idNorm === speciesNorm) score += 90;
      if (id === speciesInfo.name.replace(/-/g, "_")) score += 80;
      const suffix = id.slice(speciesInfo.name.length + 1);
      if (CANONICAL_NORMAL_SUFFIXES.has(suffix)) score += 60;
      if (!entry.tags?.includes("teambuilderexclude")) score += 10;
      // 偏好較短、無額外變體的基礎 ID
      score -= id.length * 0.01;
    } else {
      const expectedSlug = `${speciesInfo.name}${FORM_POKEAPI_SUFFIX[form]}`;
      if (idNorm === normalizeSlug(expectedSlug)) score += 100;
      if (id.endsWith(`_${form}`)) score += 80;
      if (id.includes("_standard")) score += 60;
      if (id.includes("_zen") || id.includes("_crowned")) score -= 100;
      score -= id.length * 0.01;
    }

    return { entry, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.score > -50 ? scored[0].entry : null;
}

function resolveMegaDetails(id, speciesInfo, pokemonBySlug) {
  const letterMatch = id.match(/_mega_([a-z])$/i);
  if (letterMatch) {
    const letter = letterMatch[1];
    return {
      zhName: `超級${speciesInfo.zhName}${letter.toUpperCase()}`,
      pokeApiPokemon:
        pokemonBySlug.get(`${speciesInfo.name}-mega-${letter.toLowerCase()}`) ??
        null,
    };
  }
  return {
    zhName: `超級${speciesInfo.zhName}`,
    pokeApiPokemon: pokemonBySlug.get(`${speciesInfo.name}-mega`) ?? null,
  };
}

function resolvePrimalDetails(speciesInfo, pokemonBySlug) {
  return {
    zhName: `原始${speciesInfo.zhName}`,
    pokeApiPokemon: pokemonBySlug.get(`${speciesInfo.name}-primal`) ?? null,
  };
}

function deriveCanDefendGym(id, form, tags, speciesInfo) {
  if (
    form === "mega" ||
    form === "primal" ||
    form === "shadow" ||
    form === "special"
  ) {
    return false;
  }
  if (GYM_DEFENDER_WHITELIST.has(id)) return true;
  if (speciesInfo.isLegendary || speciesInfo.isMythical) return false;

  const tagSet = Array.isArray(tags) ? new Set(tags) : new Set();
  if (
    tagSet.has("legendary") ||
    tagSet.has("mythical") ||
    tagSet.has("ultrabeast")
  ) {
    return false;
  }
  return true;
}

function deriveIsFinalEvolution(id, dexId, form, preEvolutionSpeciesIds) {
  if (
    form === "mega" ||
    form === "primal" ||
    form === "shadow" ||
    form === "special"
  ) {
    return true;
  }
  if (form === "normal" && NORMAL_FORM_FINAL_OVERRIDES.has(id)) {
    return true;
  }
  return !preEvolutionSpeciesIds.has(dexId);
}

function validateRecord(record) {
  const requiredStrings = ["id", "zhName", "enName", "form", "spriteUrl"];
  for (const field of requiredStrings) {
    if (typeof record[field] !== "string" || record[field].trim() === "") {
      throw new Error(
        `Validation failed: "${field}" must be non-empty string on ${record.id}`,
      );
    }
  }
  const requiredNumbers = [
    "dexId",
    "baseAttack",
    "baseDefense",
    "baseStamina",
    "maxCp",
  ];
  for (const field of requiredNumbers) {
    if (!Number.isInteger(record[field]) || record[field] <= 0) {
      throw new Error(
        `Validation failed: "${field}" must be positive integer on ${record.id}, got ${record[field]}`,
      );
    }
  }
  const requiredBooleans = ["canDefendGym", "isFinalEvolution"];
  for (const field of requiredBooleans) {
    if (typeof record[field] !== "boolean") {
      throw new Error(
        `Validation failed: "${field}" must be boolean on ${record.id}, got ${record[field]}`,
      );
    }
  }
  if (!(record.form in FORM_ORDER)) {
    throw new Error(`Validation failed: invalid form "${record.form}"`);
  }
  if (
    !Array.isArray(record.types) ||
    record.types.length < 1 ||
    record.types.length > 2
  ) {
    throw new Error(`Validation failed: invalid types on ${record.id}`);
  }
}

async function main() {
  console.log(
    "正在從 pvpoke、PokéAPI GraphQL v1beta2 與 Pokémon GO Hub 同步寶可夢資料...",
  );

  const [pvpokeData, graphqlResponse, goHubResults, existingGymMeta] =
    await Promise.all([
      fetchJson(PVPOKE_URL),
      fetchJson(POKEAPI_GRAPHQL_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: POKEAPI_QUERY }),
      }),
      Promise.allSettled([
        fetchText(GO_HUB_DEFENDERS_URL),
        fetchText(GO_HUB_ATTACKERS_URL),
      ]),
      readExistingGymMeta(),
    ]);

  if (!Array.isArray(pvpokeData) || pvpokeData.length === 0) {
    throw new Error("pvpoke pokemon.json 格式異常或為空陣列");
  }
  if (
    Array.isArray(graphqlResponse?.errors) &&
    graphqlResponse.errors.length > 0
  ) {
    throw new Error(
      `PokéAPI GraphQL 錯誤: ${JSON.stringify(graphqlResponse.errors)}`,
    );
  }

  const speciesList = graphqlResponse?.data?.species;
  const pokemonList = graphqlResponse?.data?.pokemon;
  if (!Array.isArray(speciesList) || speciesList.length === 0) {
    throw new Error("PokéAPI GraphQL species 資料異常或為空");
  }
  if (!Array.isArray(pokemonList) || pokemonList.length === 0) {
    throw new Error("PokéAPI GraphQL pokemon 資料異常或為空");
  }

  const pokemonBySlug = new Map();
  const defaultPokemonByDexId = new Map();
  for (const p of pokemonList) {
    pokemonBySlug.set(p.name, p);
    if (p.is_default) {
      defaultPokemonByDexId.set(p.pokemon_species_id, p);
    }
  }

  const speciesByDexId = new Map();
  const preEvolutionSpeciesIds = new Set();
  for (const s of speciesList) {
    if (
      Number.isInteger(s.evolves_from_species_id) &&
      s.evolves_from_species_id > 0
    ) {
      preEvolutionSpeciesIds.add(s.evolves_from_species_id);
    }
    const zhName = s.names?.[0]?.name?.trim();
    if (!zhName) continue;
    speciesByDexId.set(s.id, {
      dexId: s.id,
      name: s.name,
      zhName,
      isLegendary: Boolean(s.is_legendary),
      isMythical: Boolean(s.is_mythical),
      defaultPokemon: defaultPokemonByDexId.get(s.id) ?? null,
    });
  }

  const warnings = [];
  const releasedByDex = new Map();
  const normalEntriesByDex = new Map();
  const nonShadowGrouped = new Map();
  const shadowEntries = [];

  for (const entry of pvpokeData) {
    if (!entry || typeof entry.speciesId !== "string") continue;
    if (isBaseExcludedEntry(entry)) continue;

    const dexId = Number(entry.dex);
    if (!Number.isInteger(dexId) || dexId <= 0) continue;
    if (!speciesByDexId.has(dexId)) continue;

    // 排除非指定地區型的其他標籤型態（例如未列為 paldean sub-breed 的純區域占位）
    if (entry.speciesId === "tauros_paldean") continue;

    const dexList = releasedByDex.get(dexId) ?? [];
    dexList.push(entry);
    releasedByDex.set(dexId, dexList);

    const form = detectForm(entry);
    if (form === "shadow") {
      shadowEntries.push(entry);
      continue;
    }

    if (form === "normal") {
      const normalList = normalEntriesByDex.get(dexId) ?? [];
      normalList.push(entry);
      normalEntriesByDex.set(dexId, normalList);
    }

    const groupKey =
      form === "mega" ||
      form === "primal" ||
      form === "special" ||
      entry.speciesId in PALDEAN_TAUROS_OVERRIDES
        ? entry.speciesId
        : `${dexId}:${form}`;

    const list = nonShadowGrouped.get(groupKey) ?? [];
    list.push(entry);
    nonShadowGrouped.set(groupKey, list);
  }

  const canonicalNormalByDex = new Map();
  for (const [dexId, entries] of normalEntriesByDex.entries()) {
    const speciesInfo = speciesByDexId.get(dexId);
    const selected = selectCanonicalEntryForGroup(
      entries,
      "normal",
      speciesInfo,
    );
    if (selected) {
      canonicalNormalByDex.set(dexId, selected.speciesId);
    }
  }

  const [defendersRes, attackersRes] = goHubResults;
  let goHubFetchError = null;
  let mappedDefenderIds = [];
  let mappedAttackerIds = [];

  if (
    defendersRes.status !== "fulfilled" ||
    attackersRes.status !== "fulfilled"
  ) {
    const reasons = [
      defendersRes.status === "rejected"
        ? `defenders: ${defendersRes.reason?.message || defendersRes.reason}`
        : null,
      attackersRes.status === "rejected"
        ? `attackers: ${attackersRes.reason?.message || attackersRes.reason}`
        : null,
    ].filter(Boolean);
    goHubFetchError = reasons.join("; ");
  } else {
    const defSlugs = extractGoHubSlugs(defendersRes.value);
    const atkSlugs = extractGoHubSlugs(attackersRes.value);
    mappedDefenderIds = mapGoHubList(
      defSlugs,
      releasedByDex,
      canonicalNormalByDex,
      warnings,
      "defenders",
    );
    mappedAttackerIds = mapGoHubList(
      atkSlugs,
      releasedByDex,
      canonicalNormalByDex,
      warnings,
      "attackers",
    );
  }

  let shouldWriteGymMeta = true;
  let goHubTopShadowIds = new Set();

  if (
    goHubFetchError ||
    mappedDefenderIds.length < MIN_COMMON_DEFENDERS ||
    mappedAttackerIds.length < MIN_POPULAR_ATTACKERS
  ) {
    const detail = goHubFetchError
      ? `請求失敗（${goHubFetchError}）`
      : `解析名次未達最低門檻（守衛 ${mappedDefenderIds.length}/${MIN_COMMON_DEFENDERS}、打手 ${mappedAttackerIds.length}/${MIN_POPULAR_ATTACKERS}）`;

    if (!existingGymMeta) {
      throw new Error(
        `GO Hub ${detail}，且尚無既有 src/data/gym-meta.json 快照可降級（請檢查網路連線或 GO Hub URL）`,
      );
    }

    warnings.push(
      `[GO Hub 降級保護] ${detail}，完整保留既有 src/data/gym-meta.json 快照`,
    );
    shouldWriteGymMeta = false;
    goHubTopShadowIds = new Set(
      existingGymMeta.popularAttackerIds.filter((id) => id.endsWith("_shadow")),
    );
  } else {
    goHubTopShadowIds = new Set(
      mappedAttackerIds
        .slice(0, MAX_POPULAR_ATTACKERS)
        .filter((id) => id.endsWith("_shadow")),
    );
  }

  const roster = [];
  const nonShadowContextById = new Map();

  for (const [groupKey, entries] of nonShadowGrouped.entries()) {
    const first = entries[0];
    const dexId = Number(first.dex);
    const speciesInfo = speciesByDexId.get(dexId);
    const form = detectForm(first);

    const selected =
      form === "mega" ||
      form === "primal" ||
      form === "special" ||
      groupKey in PALDEAN_TAUROS_OVERRIDES
        ? first
        : selectCanonicalEntryForGroup(entries, form, speciesInfo);

    if (!selected) continue;

    const id = selected.speciesId;
    const taurosOverride = PALDEAN_TAUROS_OVERRIDES[id];
    const specialMeta = SPECIAL_FORM_META[id];

    let pokeApiPokemon = null;
    let zhName = "";

    if (taurosOverride) {
      pokeApiPokemon = pokemonBySlug.get(taurosOverride.pokeApiSlug) ?? null;
      zhName = taurosOverride.zhName;
    } else if (form === "special" && specialMeta) {
      pokeApiPokemon = pokemonBySlug.get(specialMeta.pokeApiSlug) ?? null;
      zhName = specialMeta.zhName;
    } else if (form === "mega") {
      const megaDetails = resolveMegaDetails(id, speciesInfo, pokemonBySlug);
      pokeApiPokemon = megaDetails.pokeApiPokemon;
      zhName = megaDetails.zhName;
    } else if (form === "primal") {
      const primalDetails = resolvePrimalDetails(speciesInfo, pokemonBySlug);
      pokeApiPokemon = primalDetails.pokeApiPokemon;
      zhName = primalDetails.zhName;
    } else if (form === "normal") {
      pokeApiPokemon = speciesInfo.defaultPokemon;
      zhName = speciesInfo.zhName;
    } else {
      const baseSlug = speciesInfo.name;
      const suffix = FORM_POKEAPI_SUFFIX[form];
      pokeApiPokemon =
        pokemonBySlug.get(`${baseSlug}${suffix}`) ??
        pokemonBySlug.get(`${baseSlug}${suffix}-standard`) ??
        null;
      zhName = `${FORM_ZH_PREFIX[form]}${speciesInfo.zhName}`;
    }

    nonShadowContextById.set(id, { pokeApiPokemon, zhName });

    const spriteUrl = resolveSpriteUrl(pokeApiPokemon, dexId, id, warnings);
    const types = normalizeTypes(selected.types, id);
    const maxCp = computeLv50MaxCp(selected.baseStats);
    const canDefendGym = deriveCanDefendGym(
      id,
      form,
      selected.tags,
      speciesInfo,
    );
    const isFinalEvolution = deriveIsFinalEvolution(
      id,
      dexId,
      form,
      preEvolutionSpeciesIds,
    );

    const record = {
      id,
      dexId,
      zhName,
      enName: String(selected.speciesName || id).trim(),
      form,
      types,
      spriteUrl,
      baseAttack: Math.round(selected.baseStats.atk),
      baseDefense: Math.round(selected.baseStats.def),
      baseStamina: Math.round(selected.baseStats.hp),
      maxCp,
      canDefendGym,
      isFinalEvolution,
    };

    validateRecord(record);
    roster.push(record);
  }

  for (const entry of shadowEntries) {
    const id = entry.speciesId;
    if (!goHubTopShadowIds.has(id)) continue;

    const dexId = Number(entry.dex);
    const speciesInfo = speciesByDexId.get(dexId);
    const nonShadowId = id.replace(/_shadow$/, "");
    const nonShadowContext = nonShadowContextById.get(nonShadowId);

    const pokeApiPokemon = nonShadowContext
      ? nonShadowContext.pokeApiPokemon
      : speciesInfo.defaultPokemon;
    const baseZhName = nonShadowContext
      ? nonShadowContext.zhName
      : speciesInfo.zhName;
    const zhName = `暗影${baseZhName}`;

    const spriteUrl = resolveSpriteUrl(pokeApiPokemon, dexId, id, warnings);
    const types = normalizeTypes(entry.types, id);
    const maxCp = computeLv50MaxCp(entry.baseStats);
    const canDefendGym = deriveCanDefendGym(
      id,
      "shadow",
      entry.tags,
      speciesInfo,
    );
    const isFinalEvolution = deriveIsFinalEvolution(
      id,
      dexId,
      "shadow",
      preEvolutionSpeciesIds,
    );

    const record = {
      id,
      dexId,
      zhName,
      enName: String(entry.speciesName || id).trim(),
      form: "shadow",
      types,
      spriteUrl,
      baseAttack: Math.round(entry.baseStats.atk),
      baseDefense: Math.round(entry.baseStats.def),
      baseStamina: Math.round(entry.baseStats.hp),
      maxCp,
      canDefendGym,
      isFinalEvolution,
    };

    validateRecord(record);
    roster.push(record);
  }

  if (roster.length === 0) {
    throw new Error("過濾與合併後結果為 0 筆，中止寫入以保護既有資料");
  }

  // 確定性排序：dexId 升冪 -> form 順序 -> id 升冪
  roster.sort(
    (a, b) =>
      a.dexId - b.dexId ||
      FORM_ORDER[a.form] - FORM_ORDER[b.form] ||
      a.id.localeCompare(b.id, "en"),
  );

  const rosterById = new Map(roster.map((item) => [item.id, item]));
  let gymMetaToWrite = null;

  if (shouldWriteGymMeta) {
    const commonDefenderIds = mappedDefenderIds
      .filter((id) => rosterById.get(id)?.canDefendGym === true)
      .slice(0, MAX_COMMON_DEFENDERS);
    const popularAttackerIds = mappedAttackerIds
      .filter((id) => rosterById.has(id))
      .slice(0, MAX_POPULAR_ATTACKERS);

    if (
      commonDefenderIds.length < MIN_COMMON_DEFENDERS ||
      popularAttackerIds.length < MIN_POPULAR_ATTACKERS
    ) {
      const detail = `對齊圖鑑後名次不足（合法守衛 ${commonDefenderIds.length}/${MIN_COMMON_DEFENDERS}、打手 ${popularAttackerIds.length}/${MIN_POPULAR_ATTACKERS}）`;
      if (!existingGymMeta) {
        throw new Error(
          `GO Hub ${detail}，且無既有 src/data/gym-meta.json 快照可降級`,
        );
      }
      warnings.push(
        `[GO Hub 降級保護] ${detail}，完整保留既有 src/data/gym-meta.json 快照`,
      );
    } else {
      gymMetaToWrite = {
        commonDefenderIds,
        popularAttackerIds,
      };
    }
  }

  const jsonContent = `${JSON.stringify(roster, null, 2)}\n`;
  const rawBytes = Buffer.byteLength(jsonContent, "utf8");
  const gzipBytes = gzipSync(jsonContent).byteLength;

  await writeAtomicFile(OUTPUT_PATH, TEMP_PATH, jsonContent);

  let metaStatsMessage = "維持既有 src/data/gym-meta.json 快照";
  if (gymMetaToWrite) {
    const metaJsonContent = `${JSON.stringify(gymMetaToWrite, null, 2)}\n`;
    const metaRawBytes = Buffer.byteLength(metaJsonContent, "utf8");
    const metaGzipBytes = gzipSync(metaJsonContent).byteLength;
    await writeAtomicFile(
      GYM_META_OUTPUT_PATH,
      GYM_META_TEMP_PATH,
      metaJsonContent,
    );
    metaStatsMessage = `守衛 Top ${gymMetaToWrite.commonDefenderIds.length} / 打手 Top ${gymMetaToWrite.popularAttackerIds.length}（raw ${(metaRawBytes / 1024).toFixed(2)} KB / gzip ${(metaGzipBytes / 1024).toFixed(2)} KB）`;
  }

  for (const warn of warnings) {
    console.warn(warn);
  }

  const formCounts = roster.reduce((acc, item) => {
    acc[item.form] = (acc[item.form] ?? 0) + 1;
    return acc;
  }, {});
  const defendableCount = roster.filter((item) => item.canDefendGym).length;
  const finalEvolutionCount = roster.filter(
    (item) => item.isFinalEvolution,
  ).length;

  console.log(`同步完成：共 ${roster.length} 筆寶可夢`);
  console.log(`型態統計：${JSON.stringify(formCounts)}`);
  console.log(
    `守衛／進化統計：可守衛 ${defendableCount} 筆 / 最終進化 ${finalEvolutionCount} 筆`,
  );
  console.log(`GO Hub Meta：${metaStatsMessage}`);
  console.log(`警告數量：${warnings.length} 筆`);
  console.log(
    `圖鑑體積：raw ${(rawBytes / 1024).toFixed(2)} KB / gzip ${(gzipBytes / 1024).toFixed(2)} KB`,
  );

  if (gzipBytes >= 60 * 1024) {
    console.warn(
      `警告：gzip 體積 ${(gzipBytes / 1024).toFixed(2)} KB 已達或超過 60 KB 目標上限`,
    );
  }
}

main().catch((error) => {
  console.error("同步失敗（已保留既有靜態資料，未進行覆寫）：", error);
  process.exit(1);
});
