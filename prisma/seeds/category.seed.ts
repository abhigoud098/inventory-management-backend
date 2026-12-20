import type { PrismaClient } from '../../src/generated/prisma/client';

const categories = [
  {
    id: 'cat_beverages',
    name: 'Beverages & Cold Drinks',
    icon: '🥤',
    color: '#3B82F6',
  },
  { id: 'cat_dairy', name: 'Dairy & Bakery', icon: '🥛', color: '#10B981' },
  {
    id: 'cat_snacks',
    name: 'Snacks & Instant Food',
    icon: '🍜',
    color: '#F59E0B',
  },
  {
    id: 'cat_staples',
    name: 'Staples & Groceries',
    icon: '🌾',
    color: '#8B5CF6',
  },
  {
    id: 'cat_personal_care',
    name: 'Personal Care & Hygiene',
    icon: '🧼',
    color: '#EC4899',
  },
  {
    id: 'cat_apparel',
    name: 'Apparel & Clothing',
    icon: '👕',
    color: '#06B6D4',
  },
  {
    id: 'cat_electronics',
    name: 'Electronics & Accessories',
    icon: '🔌',
    color: '#6366F1',
  },
];
export async function seedCategories(prisma: PrismaClient) {
  for (const { id, ...data } of categories) {
    await prisma.category.upsert({
      where: { id },
      create: { id, ...data },
      update: data,
    });
  }
}
