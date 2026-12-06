// One-off helper: copies the Unsplash word photos into public/images/words/<slug>.jpg.
// Run with: node scripts/download-word-images.mjs
// Only the exact URLs listed below are fetched (host: images.unsplash.com). Existing files are skipped.
// Each word gets its own file, even when two words used the same photo, so each can be replaced alone.
import { mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WORD_PHOTOS = {
  "Mario": "https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?w=200&h=200&fit=crop",
  "Luigi": "https://images.unsplash.com/photo-1560343090-f0409e92791a?w=200&h=200&fit=crop",
  "Peach": "https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=200&h=200&fit=crop",
  "Toad": "https://images.unsplash.com/photo-1509423350716-97f9360b4e09?w=200&h=200&fit=crop",
  "Bowser": "https://images.unsplash.com/photo-1597140943860-eb0e3e0fd723?w=200&h=200&fit=crop",
  "Yoshi": "https://images.unsplash.com/photo-1504006833117-8886a355efbf?w=200&h=200&fit=crop",
  "Sonic": "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=200&h=200&fit=crop",
  "Tails": "https://images.unsplash.com/photo-1474511320723-9a56873571b7?w=200&h=200&fit=crop",
  "Knuckles": "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=200&h=200&fit=crop",
  "Amy": "https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=200&h=200&fit=crop",
  "Shadow": "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=200&h=200&fit=crop",
  "Eggman": "https://images.unsplash.com/photo-1606567595334-d39972c85dfd?w=200&h=200&fit=crop",
  "Chase": "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=200&h=200&fit=crop",
  "Marshall": "https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?w=200&h=200&fit=crop",
  "Skye": "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=200&h=200&fit=crop",
  "Rubble": "https://images.unsplash.com/photo-1517849845537-4d257902454a?w=200&h=200&fit=crop",
  "Rocky": "https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=200&h=200&fit=crop",
  "Zuma": "https://images.unsplash.com/photo-1518717758536-85ae29035b6d?w=200&h=200&fit=crop",
  "Dog": "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=200&h=200&fit=crop",
  "Cat": "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=200&h=200&fit=crop",
  "Bird": "https://images.unsplash.com/photo-1444464666168-49d633b86797?w=200&h=200&fit=crop",
  "Fish": "https://images.unsplash.com/photo-1524704654690-b56c05c78a00?w=200&h=200&fit=crop",
  "Lion": "https://images.unsplash.com/photo-1546182990-dffeafbe841d?w=200&h=200&fit=crop",
  "Elephant": "https://images.unsplash.com/photo-1557050543-4d5f4e07ef46?w=200&h=200&fit=crop",
  "Monkey": "https://images.unsplash.com/photo-1540573133985-87b6da6d54a9?w=200&h=200&fit=crop",
  "Rabbit": "https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?w=200&h=200&fit=crop",
  "Horse": "https://images.unsplash.com/photo-1553284965-83fd3e82fa5a?w=200&h=200&fit=crop",
  "Bear": "https://images.unsplash.com/photo-1589656966895-2f33e7653819?w=200&h=200&fit=crop",
  "Mom": "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&h=200&fit=crop",
  "Dad": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop",
  "Brother": "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&h=200&fit=crop",
  "Sister": "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=200&h=200&fit=crop",
  "Baby": "https://images.unsplash.com/photo-1519689680058-324335c77eba?w=200&h=200&fit=crop",
  "Grandma": "https://images.unsplash.com/photo-1581579186913-45ac3e6efe93?w=200&h=200&fit=crop",
  "Grandpa": "https://images.unsplash.com/photo-1566616213894-2d4e1baee5d8?w=200&h=200&fit=crop",
  "Table": "https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?w=200&h=200&fit=crop",
  "Chair": "https://images.unsplash.com/photo-1506439773649-6e0eb8cfb237?w=200&h=200&fit=crop",
  "Bed": "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=200&h=200&fit=crop",
  "Door": "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&h=200&fit=crop",
  "Window": "https://images.unsplash.com/photo-1509644851169-2acc08aa25b5?w=200&h=200&fit=crop",
  "Lamp": "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=200&h=200&fit=crop",
  "Hand": "https://images.unsplash.com/photo-1577896851231-70ef18881754?w=200&h=200&fit=crop",
  "Eye": "https://images.unsplash.com/photo-1494869042583-f6c911f04b4c?w=200&h=200&fit=crop",
  "Ear": "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=200&h=200&fit=crop",
  "Nose": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop",
  "Mouth": "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&h=200&fit=crop",
  "Ball": "https://images.unsplash.com/photo-1575361204480-aadea25e6e68?w=200&h=200&fit=crop",
  "Goal": "https://images.unsplash.com/photo-1551958219-acbc608c6377?w=200&h=200&fit=crop",
  "Player": "https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?w=200&h=200&fit=crop",
  "Referee": "https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=200&h=200&fit=crop",
  "Trophy": "https://images.unsplash.com/photo-1567427017947-545c5f8d16ad?w=200&h=200&fit=crop",
  "Red": "https://images.unsplash.com/photo-1557682250-33bd709cbe85?w=200&h=200&fit=crop",
  "Blue": "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&h=200&fit=crop",
  "Green": "https://images.unsplash.com/photo-1560807707-8cc77767d783?w=200&h=200&fit=crop",
  "Yellow": "https://images.unsplash.com/photo-1576086213369-97a306d36557?w=200&h=200&fit=crop",
  "Orange": "https://images.unsplash.com/photo-1557800636-894a64c1696f?w=200&h=200&fit=crop",
  "Purple": "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=200&h=200&fit=crop",
};

const outDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/images/words");
// Same rule as slugify() in src/data/vocabularyUtils.ts
const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const exists = (file) => access(file).then(() => true, () => false);

await mkdir(outDir, { recursive: true });
let downloaded = 0, skipped = 0, failed = 0, bytes = 0;

for (const [word, url] of Object.entries(WORD_PHOTOS)) {
  const parsed = new URL(url);
  if (parsed.hostname !== "images.unsplash.com") throw new Error(`Unexpected host for ${word}: ${url}`);
  const file = path.join(outDir, `${slugify(word)}.jpg`);
  if (await exists(file)) { skipped++; continue; }
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) throw new Error("not a JPEG");
    await writeFile(file, buf);
    downloaded++; bytes += buf.length;
  } catch (error) {
    failed++;
    console.error(`FAILED ${word}: ${error.message}`);
  }
}

console.log(`Done: ${downloaded} downloaded (${(bytes / 1024).toFixed(0)} kB), ${skipped} skipped, ${failed} failed.`);
if (failed) process.exitCode = 1;
