/* Pure gem parser and exchange algorithm, preserved from the supplied calculator. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ErinnGem=factory()})(globalThis,()=>{
'use strict';
const TAGS = [
      { short: "강", name: "강타" },
      { short: "연", name: "연타" },
      { short: "원", name: "원소" },
      { short: "이", name: "이동" },
      { short: "생", name: "생존" },
      { short: "소", name: "소환" },
      { short: "보", name: "보조" },
      { short: "방", name: "방해" }
    ];
    const TAG_ORDER = new Map(TAGS.map((tag, index) => [tag.short, index]));
    const VALID_TAGS = new Set(TAGS.map(tag => tag.short));
    const DEFAULT_COUNT_COLUMN = "__default_count__";


    function guessColumn(columns, names, useFallback) {
      const lowered = names.map(name => name.toLowerCase());
      return columns.find(column => lowered.includes(String(column).trim().toLowerCase())) || (useFallback ? columns[0] || "" : "");
    }


    function entriesFromText(text) {
      if (text.includes(",")) return entriesFromCsvText(text);
      return entriesFromPairText(text);
    }

    function entriesFromCsvText(text) {
      const rows = parseCsvRows(text);
      const firstRow = rows[0] || [];
      const hasHeader = firstRow.some(value => isKnownColumnName(value));
      const dataRows = hasHeader ? rows.slice(1) : rows;
      const columns = hasHeader ? firstRow.map((value, index) => value.trim() || `컬럼${index + 1}`) : ["태그", "개수"];
      const tagIndex = hasHeader ? Math.max(0, columns.indexOf(guessColumn(columns, ["태그", "tag", "type", "타입", "조합"], true))) : 0;
      const countGuess = hasHeader ? guessColumn(columns, ["개수", "count", "cnt", "수량", "qty"], false) : "개수";
      const countIndex = hasHeader && countGuess ? columns.indexOf(countGuess) : 1;

      return dataRows.map((row, index) => {
        const rawTags = String(row[tagIndex] || "").trim();
        const count = parseCount(row[countIndex], 1);
        if (!rawTags) throw new Error(`${index + (hasHeader ? 2 : 1)}번째 행의 태그가 비어 있습니다.`);
        if (!Number.isFinite(count)) throw new Error(`${index + (hasHeader ? 2 : 1)}번째 행의 개수가 숫자가 아닙니다.`);
        return normalizeEntry(rawTags, count, index + (hasHeader ? 2 : 1));
      });
    }

    function entriesFromPairText(text) {
      return text.split(/\r?\n/).map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) return null;
        const parts = trimmed.split(/\s+/);
        const countText = parts.length > 1 ? parts.pop() : "";
        const rawTags = parts.join("");
        const count = parseCount(countText, 1);
        if (!Number.isFinite(count)) throw new Error(`${index + 1}번째 줄의 개수가 숫자가 아닙니다.`);
        return normalizeEntry(rawTags, count, index + 1);
      }).filter(Boolean);
    }

    function normalizeEntry(rawTags, count, lineNumber) {
      const tags = Array.from(String(rawTags).replace(/\s+/g, ""));
      if (tags.length === 0) throw new Error(`${lineNumber}번째 데이터의 태그가 비어 있습니다.`);

      const invalid = tags.filter(tag => !VALID_TAGS.has(tag));
      if (invalid.length > 0) {
        throw new Error(`${lineNumber}번째 데이터에 알 수 없는 태그가 있습니다: ${Array.from(new Set(invalid)).join(", ")}`);
      }
      if (count < 0) throw new Error(`${lineNumber}번째 데이터의 개수는 0 이상이어야 합니다.`);

      const canonical = tags.slice().sort(compareTags).join("");
      return {
        raw: rawTags,
        canonical,
        tags,
        count
      };
    }

    function parseCount(value, fallback = NaN) {
      const cleaned = String(value || "").replaceAll(",", "").trim();
      if (!cleaned) return fallback;
      return Number(cleaned);
    }

    function compareTags(a, b) {
      return TAG_ORDER.get(a) - TAG_ORDER.get(b);
    }

    function aggregate(entries) {
      const groups = new Map();
      const tagCounts = new Map(TAGS.map(tag => [tag.short, 0]));
      let total = 0;

      entries.forEach(entry => {
        total += entry.count;
        entry.tags.forEach(tag => {
          tagCounts.set(tag, tagCounts.get(tag) + entry.count);
        });

        if (!groups.has(entry.canonical)) {
          groups.set(entry.canonical, {
            canonical: entry.canonical,
            count: 0,
            forms: new Map()
          });
        }
        const group = groups.get(entry.canonical);
        group.count += entry.count;
        group.forms.set(entry.raw, (group.forms.get(entry.raw) || 0) + entry.count);
      });

      return {
        inputRows: entries.length,
        total,
        groups: Array.from(groups.values()).sort((a, b) => b.count - a.count || a.canonical.localeCompare(b.canonical, "ko")),
        tagCounts
      };
    }


    function formatForms(forms) {
      return Array.from(forms.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko"))
        .map(([form, count]) => `${form} ${formatNumber(count)}`)
        .join(", ");
    }

    function buildResultText(result) {
      const lines = [
        `입력 수: ${formatNumber(result.inputRows)}`,
        `총 개수: ${formatNumber(result.total)}`,
        `조합 수: ${formatNumber(result.groups.length)}`,
        "",
        "[보석 태그 목록]",
        "보석 태그,개수,입력 태그"
      ];

      result.groups.forEach(group => {
        lines.push(`${group.canonical},${group.count},"${formatForms(group.forms)}"`);
      });

      lines.push("", "[태그별 개수]", "태그,이름,개수");
      TAGS.forEach(tag => {
        lines.push(`${tag.short},${tag.name},${result.tagCounts.get(tag.short) || 0}`);
      });

      if (result.recommendation && result.recommendation.priorityTiers.length > 0) {
        lines.push("", "[태그 교환 추천]");
        lines.push(`추천 교환 : ${result.recommendation.swaps.length ? result.recommendation.swaps.join(" / ") : "교환 없음"}`);
        lines.push("순위,목표 조합,현재 개수,추천 후,변화");
        result.recommendation.rows.forEach(row => {
          lines.push(`${row.rank},${row.comboName},${row.before},${row.after},${row.after - row.before}`);
        });
        lines.push("", "[교환 후 보석 태그 목록]");
        lines.push("보석 태그,개수,입력 태그");
        result.recommendation.afterGroups.forEach(group => {
          lines.push(`${group.canonical},${group.count},"${formatForms(group.forms)}"`);
        });
      }
      return lines.join("\n");
    }


    function parsePriorityTier(value) {
      return String(value || "")
        .split(/[,\s]+/)
        .map(part => part.trim())
        .filter(Boolean)
        .map(normalizePriorityCombo);
    }

    function normalizePriorityCombo(value) {
      const cleaned = String(value || "").replace(/\s+/g, "").trim();
      if (!cleaned) return "";

      let tags = [];
      let remaining = cleaned;
      while (remaining.length > 0) {
        const byName = TAGS.find(tag => remaining.startsWith(tag.name));
        if (byName) {
          tags.push(byName.short);
          remaining = remaining.slice(byName.name.length);
          continue;
        }
        const shortTag = remaining[0];
        if (!VALID_TAGS.has(shortTag)) {
          throw new Error(`알 수 없는 우선순위 조합입니다: ${value}`);
        }
        tags.push(shortTag);
        remaining = remaining.slice(1);
      }

      if (tags.length > 3) throw new Error(`우선순위 조합은 최대 3개 태그까지 입력할 수 있습니다: ${value}`);
      const duplicates = tags.filter((tag, index) => tags.indexOf(tag) !== index);
      if (duplicates.length > 0) throw new Error(`우선순위 조합 안에 같은 태그가 반복되었습니다: ${value}`);
      return tags.sort(compareTags).join("");
    }

    function buildSwapRecommendation(groups, priorityTiers) {
      if (priorityTiers.length === 0) {
        return { priorityTiers: [], swaps: [], rows: [] };
      }

      const permutations = buildPermutations(TAGS.map(tag => tag.short));
      let best = null;

      permutations.forEach(permutation => {
        const sourceToTarget = new Map();
        TAGS.forEach((tag, index) => {
          sourceToTarget.set(tag.short, permutation[index]);
        });

        const mappedCounts = countMappedCombos(groups, sourceToTarget);
        const score = priorityTiers.map(tier => sumTierCount(tier, mappedCounts));
        const swaps = swapsForMapping(sourceToTarget);

        if (!best || compareScore(score, swaps.length, best.score, best.swaps.length) > 0) {
          best = { sourceToTarget, mappedCounts, score, swaps };
        }
      });

      const currentCounts = new Map(groups.map(group => [group.canonical, group.count]));
      const rows = priorityTiers.flatMap((tier, tierIndex) => tier.map(combo => {
        const before = countIncludedCombos(combo, currentCounts);
        const after = countIncludedCombos(combo, best.mappedCounts);
        return {
          rank: tierIndex + 1,
          combo,
          comboName: formatCombo(combo),
          before,
          after
        };
      }));

      const afterGroups = buildMappedGroups(groups, best.sourceToTarget);

      const plan = swapPlanForMapping(best.sourceToTarget);
      const transitions = groups.map(group => ({before:group.canonical, after:mapCombo(group.canonical,best.sourceToTarget), count:group.count}));
      return { priorityTiers, swaps: best.swaps, rows, afterGroups, steps:plan.steps, transitions };
    }

    function sumTierCount(tier, counts) {
      return tier.reduce((total, combo) => total + countIncludedCombos(combo, counts), 0);
    }

    function countIncludedCombos(targetCombo, counts) {
      let total = 0;
      counts.forEach((count, combo) => {
        if (includesCombo(combo, targetCombo)) total += count;
      });
      return total;
    }

    function includesCombo(combo, targetCombo) {
      return Array.from(targetCombo).every(tag => combo.includes(tag));
    }

    function buildPermutations(items) {
      const result = [];
      const used = new Set();
      const current = [];

      function visit() {
        if (current.length === items.length) {
          result.push(current.slice());
          return;
        }
        items.forEach(item => {
          if (used.has(item)) return;
          used.add(item);
          current.push(item);
          visit();
          current.pop();
          used.delete(item);
        });
      }

      visit();
      return result;
    }

    function countMappedCombos(groups, sourceToTarget) {
      const counts = new Map();
      groups.forEach(group => {
        const mapped = mapCombo(group.canonical, sourceToTarget);
        counts.set(mapped, (counts.get(mapped) || 0) + group.count);
      });
      return counts;
    }

    function buildMappedGroups(groups, sourceToTarget) {
      const mappedGroups = new Map();
      groups.forEach(group => {
        const canonical = mapCombo(group.canonical, sourceToTarget);
        if (!mappedGroups.has(canonical)) {
          mappedGroups.set(canonical, {
            canonical,
            count: 0,
            forms: new Map()
          });
        }

        const mappedGroup = mappedGroups.get(canonical);
        mappedGroup.count += group.count;
        group.forms.forEach((count, form) => {
          const mappedForm = mapCombo(form, sourceToTarget);
          mappedGroup.forms.set(mappedForm, (mappedGroup.forms.get(mappedForm) || 0) + count);
        });
      });

      return Array.from(mappedGroups.values()).sort((a, b) => b.count - a.count || a.canonical.localeCompare(b.canonical, "ko"));
    }

    function mapCombo(combo, sourceToTarget) {
      return Array.from(String(combo).replace(/\s+/g, ""))
        .map(tag => sourceToTarget.get(tag) || tag)
        .sort(compareTags)
        .join("");
    }

    function compareScore(score, swapCount, bestScore, bestSwapCount) {
      for (let index = 0; index < score.length; index += 1) {
        if (score[index] !== bestScore[index]) return score[index] - bestScore[index];
      }
      return bestSwapCount - swapCount;
    }

    function swapsForMapping(sourceToTarget) { return swapPlanForMapping(sourceToTarget).swaps; }
    function swapPlanForMapping(sourceToTarget) {
      const current = new Map(TAGS.map(tag => [tag.short, tag.short]));
      const swaps = [], steps = [];

      TAGS.forEach(source => {
        const sourceTag = source.short;
        const desiredLabel = sourceToTarget.get(sourceTag);
        const currentLabel = current.get(sourceTag);
        if (currentLabel === desiredLabel) return;

        const otherSource = TAGS.find(candidate => current.get(candidate.short) === desiredLabel).short;
        swaps.push(`${getTagName(currentLabel)} ↔ ${getTagName(desiredLabel)}`);
        steps.push({from:currentLabel,to:desiredLabel,fromName:getTagName(currentLabel),toName:getTagName(desiredLabel)});

        current.set(sourceTag, desiredLabel);
        current.set(otherSource, currentLabel);
      });

      return {swaps,steps};
    }


    function getTagName(shortName) {
      return TAGS.find(tag => tag.short === shortName).name;
    }

    function formatCombo(combo) {
      const names = Array.from(combo).map(getTagName).join("+");
      return `${combo} (${names})`;
    }

    function parseCsv(text) {
      const rows = parseCsvRows(text);
      if (rows.length === 0) throw new Error("CSV 내용이 비어 있습니다.");

      const columns = rows[0].map((column, index) => column.trim() || `컬럼${index + 1}`);
      const dataRows = rows.slice(1).map(values => {
        const item = {};
        columns.forEach((column, index) => {
          item[column] = String(values[index] || "").trim();
        });
        return item;
      });

      return { columns, rows: dataRows };
    }

    function parseCsvRows(text) {
      const rows = [];
      let row = [];
      let cell = "";
      let inQuotes = false;

      for (let i = 0; i < text.length; i += 1) {
        const char = text[i];
        const next = text[i + 1];
        if (char === '"') {
          if (inQuotes && next === '"') {
            cell += '"';
            i += 1;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === "," && !inQuotes) {
          row.push(cell);
          cell = "";
        } else if ((char === "\n" || char === "\r") && !inQuotes) {
          if (char === "\r" && next === "\n") i += 1;
          row.push(cell);
          if (row.some(value => value.trim() !== "")) rows.push(row);
          row = [];
          cell = "";
        } else {
          cell += char;
        }
      }

      row.push(cell);
      if (row.some(value => value.trim() !== "")) rows.push(row);
      return rows;
    }

    function isKnownColumnName(value) {
      const normalized = String(value || "").trim().toLowerCase();
      return ["태그", "tag", "type", "타입", "조합", "개수", "count", "cnt", "수량", "qty"].includes(normalized);
    }


    function formatNumber(value) {
      return Number(value).toLocaleString("ko-KR", {
        maximumFractionDigits: 2
      });
    }

    function formatSignedNumber(value) {
      const formatted = formatNumber(value);
      return value > 0 ? `+${formatted}` : formatted;
    }

function analyzeText(text){const entries=entriesFromText(text);if(!entries.length)throw Error('분석할 데이터가 없습니다.');return aggregate(entries)}
function analyzeCsv(text,tagKey,countKey=DEFAULT_COUNT_COLUMN){const parsed=parseCsv(text);if(!parsed.columns.includes(tagKey))throw Error('태그 컬럼을 선택하세요.');const entries=parsed.rows.map((r,i)=>normalizeEntry(String(r[tagKey]||'').trim(),countKey===DEFAULT_COUNT_COLUMN?1:parseCount(r[countKey],1),i+2));if(!entries.length)throw Error('분석할 데이터가 없습니다.');return aggregate(entries)}
function priorities(values){const tiers=values.map(parsePriorityTier).filter(t=>t.length);const all=tiers.flat();if(new Set(all).size!==all.length)throw Error('우선순위 조합이 중복되었습니다.');if(!tiers.length)throw Error('우선순위 조합을 하나 이상 입력하세요.');return tiers}
return {TAGS,DEFAULT_COUNT_COLUMN,analyzeText,analyzeCsv,aggregate,priorities,parseCsv,guessColumn,buildSwapRecommendation,buildResultText,formatForms,formatCombo};

});
