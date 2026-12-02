import "./load-env";
import { PrismaClient } from "@prisma/client";
import {
  RAW_REAL_TRAINING_CATALOG,
  normalizeCatalogRecord,
} from "../src/lib/data/real-training-catalog";

const dbUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
const prisma = new PrismaClient(
  dbUrl ? { datasources: { db: { url: dbUrl } } } : undefined
);

async function main() {
  console.log("=== REPLACING DUMMY TRAINING CATALOG WITH REAL DATA IN POSTGRESQL ===");

  const normalized = RAW_REAL_TRAINING_CATALOG.map(normalizeCatalogRecord);

  await prisma.$transaction(async (tx) => {
    const deleted = await tx.trainingCatalog.deleteMany({
      where: {
        OR: [
          { id: { startsWith: "TRN-BC-" } },
          { id: { notIn: normalized.map((item) => item.id) } },
        ],
      },
    });
    if (deleted.count > 0) {
      console.log(`Removed ${deleted.count} legacy/dummy rows from training_catalog.`);
    }

    for (const item of normalized) {
      await tx.trainingCatalog.upsert({
        where: { id: item.id },
        create: item,
        update: item,
      });
    }
  });

  const total = await prisma.trainingCatalog.count();
  console.log(`Done! training_catalog now holds ${total} real items (BC + MTL).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
