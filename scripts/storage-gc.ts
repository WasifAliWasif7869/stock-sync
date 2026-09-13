/**
 * Deletes stored objects that no record owns — uploads left behind when a form
 * was abandoned before saving.
 *
 * Objects newer than the grace period are always kept, because an upload that is
 * sitting in an open form is unreferenced by design and must not be collected
 * out from under whoever is still editing.
 *
 *   npm run storage:gc -- --dry-run          # list what would go, delete nothing
 *   npm run storage:gc -- --hours 48
 *   npm run storage:gc
 */
import { storage, storageDriverName } from "../src/lib/storage";
import { listReferencedKeys } from "../src/lib/storage/references";

function readArg(name: string): string | undefined {
  const flag = `--${name}`;
  const index = process.argv.indexOf(flag);
  if (index !== -1 && process.argv[index + 1]) return process.argv[index + 1];
  const inline = process.argv.find((arg) => arg.startsWith(`${flag}=`));
  return inline ? inline.slice(flag.length + 1) : undefined;
}

const formatSize = (bytes: number): string =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)}MB`
    : `${Math.max(1, Math.round(bytes / 1024))}KB`;

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const hours = Number(readArg("hours") ?? 24);
  if (!Number.isFinite(hours) || hours < 0) {
    console.error("--hours must be a non-negative number.");
    process.exit(1);
  }

  const cutoff = Date.now() - hours * 60 * 60 * 1000;

  console.log(`Storage driver: ${storageDriverName}`);
  console.log(`Grace period:   ${hours}h (objects newer than this are kept)\n`);

  const [objects, referenced] = await Promise.all([storage.list(), listReferencedKeys()]);

  const orphans = objects.filter((object) => {
    if (referenced.has(object.key)) return false;
    const stamp = object.lastModified?.getTime();
    return stamp === undefined || stamp < cutoff;
  });

  const tooRecent = objects.filter(
    (object) =>
      !referenced.has(object.key) &&
      object.lastModified !== null &&
      object.lastModified.getTime() >= cutoff,
  );

  console.log(`Objects in storage: ${objects.length}`);
  console.log(
    `Owned by a record:  ${objects.length - orphans.length - tooRecent.length}`,
  );
  console.log(`Within grace:       ${tooRecent.length}`);
  console.log(`Collectable:        ${orphans.length}`);

  if (orphans.length === 0) {
    console.log("\nNothing to collect.");
    return;
  }

  const bytes = orphans.reduce((total, object) => total + object.size, 0);
  console.log(`\nOrphans (${formatSize(bytes)}):`);
  for (const object of orphans.slice(0, 40)) {
    console.log(`  ${object.key}  ${formatSize(object.size)}`);
  }
  if (orphans.length > 40) console.log(`  … and ${orphans.length - 40} more`);

  if (dryRun) {
    console.log("\nDry run — nothing was deleted.");
    return;
  }

  await storage.deleteMany(orphans.map((object) => object.key));
  console.log(`\nDeleted ${orphans.length} object(s), freeing ${formatSize(bytes)}.`);
}

main().catch((error) => {
  console.error("\nStorage cleanup failed:");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
