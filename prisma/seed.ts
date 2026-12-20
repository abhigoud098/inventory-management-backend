import { seedCategories } from './seeds/category.seed';
import 'dotenv/config';
import { Command } from 'commander';
import { PrismaClient } from '../src/generated/prisma/client';

const program = new Command();
program.option('--seed-only <name>', 'Specify a seed name').parse(process.argv);

const prisma = new PrismaClient();

async function main() {
  const options = program.opts();

  if (!options.seedOnly || options.seedOnly === 'categories')
    await seedCategories(prisma);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
