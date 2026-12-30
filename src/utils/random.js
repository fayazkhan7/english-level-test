export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createRandom(seed) {
  return mulberry32(typeof seed === 'number' ? seed : hashString(String(seed)));
}

export function shuffleItems(items, random = Math.random) {
  const copy = Array.isArray(items) ? [...items] : [];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

export function sampleWithoutReplacement(items, count, random = Math.random) {
  if (count > items.length) {
    throw new Error(`Cannot sample ${count} items from ${items.length}.`);
  }
  const pool = shuffleItems(items, random);
  return pool.slice(0, count);
}

export function interleaveLevels(groups, levelOrder) {
  const pointers = Object.fromEntries(levelOrder.map((level) => [level, 0]));
  const result = [];
  let remaining = levelOrder.reduce((sum, level) => sum + groups[level].length, 0);
  while (remaining > 0) {
    for (const level of levelOrder) {
      if (pointers[level] >= groups[level].length) continue;
      result.push(groups[level][pointers[level]]);
      pointers[level] += 1;
      remaining -= 1;
    }
  }
  return result;
}