import { PrismaClient, Prisma, PaymentMethod, ProductUnit } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  ALL_PERMISSIONS,
  PERMISSIONS,
  ROLES,
  ROLE_PERMISSIONS,
  type RoleName,
} from "../src/lib/permissions";

const prisma = new PrismaClient();
const D = (value: Prisma.Decimal.Value) => new Prisma.Decimal(value);

// Deterministic PRNG so repeated seeds produce the same demo data.
let seedState = 987654321;
const random = (): number => {
  seedState = (seedState * 1664525 + 1013904223) % 4294967296;
  return seedState / 4294967296;
};
const randomInt = (min: number, max: number) =>
  Math.floor(random() * (max - min + 1)) + min;
const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)];
const chance = (probability: number) => random() < probability;

const slugify = (input: string) =>
  input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const daysAgo = (days: number) => {
  const date = new Date();
  date.setHours(9, 0, 0, 0);
  date.setDate(date.getDate() - days);
  return date;
};

const pad = (value: number, size = 5) => String(value).padStart(size, "0");

// ---------------------------------------------------------------------------

async function seedPermissions() {
  for (const key of ALL_PERMISSIONS) {
    const meta = PERMISSIONS[key];
    await prisma.permission.upsert({
      where: { key },
      create: { key, group: meta.group, label: meta.label },
      update: { group: meta.group, label: meta.label },
    });
  }

  const permissions = await prisma.permission.findMany();
  const byKey = new Map(permissions.map((p) => [p.key, p.id]));

  for (const roleName of Object.keys(ROLES) as RoleName[]) {
    const meta = ROLES[roleName];
    const role = await prisma.role.upsert({
      where: { name: roleName },
      create: {
        name: roleName,
        label: meta.label,
        description: meta.description,
        isSystem: true,
      },
      update: { label: meta.label, description: meta.description, isSystem: true },
    });

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: ROLE_PERMISSIONS[roleName]
        .map((key) => byKey.get(key))
        .filter((id): id is string => Boolean(id))
        .map((permissionId) => ({ roleId: role.id, permissionId })),
      skipDuplicates: true,
    });
  }

  console.log(`  permissions: ${permissions.length}, roles: 3`);
}

async function seedUsers() {
  const roles = await prisma.role.findMany();
  const roleId = (name: string) => roles.find((r) => r.name === name)!.id;

  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@stocksync.app";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Admin@12345";

  const people: { name: string; email: string; role: string; password: string }[] = [
    { name: "Ayesha Khan", email: adminEmail, role: "ADMIN", password: adminPassword },
    {
      name: "Bilal Ahmed",
      email: "manager@stocksync.app",
      role: "MANAGER",
      password: "Manager@12345",
    },
    {
      name: "Sana Iqbal",
      email: "staff@stocksync.app",
      role: "STAFF",
      password: "Staff@12345",
    },
  ];

  const created = [];
  for (const person of people) {
    const passwordHash = await bcrypt.hash(person.password, 10);
    created.push(
      await prisma.user.upsert({
        where: { email: person.email },
        create: {
          email: person.email,
          name: person.name,
          passwordHash,
          roleId: roleId(person.role),
        },
        update: { name: person.name, passwordHash, roleId: roleId(person.role) },
      }),
    );
  }

  console.log(`  users: ${created.length}`);
  return { admin: created[0], manager: created[1], staff: created[2] };
}

async function seedSettings() {
  await prisma.setting.upsert({
    where: { id: "singleton" },
    create: {
      id: "singleton",
      businessName: "Meridian Trading Co.",
      legalName: "Meridian Trading Company (Pvt) Ltd",
      address: "Shop 14-16, Tariq Centre, Main Boulevard, Lahore 54000",
      phone: "+92 42 3578 1200",
      email: "hello@meridiantrading.pk",
      website: "https://meridiantrading.pk",
      taxNumber: "NTN 4821937-6",
      currencyCode: "PKR",
      currencySymbol: "Rs.",
      defaultTaxRate: D(0),
      invoiceTerms:
        "Payment is due within 14 days of the invoice date. Goods remain the property of Meridian Trading Co. until paid in full.",
      invoiceNotes: "Thank you for your business.",
    },
    update: {},
  });
}

const EXPENSE_CATEGORIES = [
  { name: "Rent", color: "#6366f1" },
  { name: "Electricity", color: "#f59e0b" },
  { name: "Internet", color: "#06b6d4" },
  { name: "Salaries", color: "#10b981" },
  { name: "Transport", color: "#8b5cf6" },
  { name: "Marketing", color: "#ec4899" },
  { name: "Maintenance", color: "#f97316" },
  { name: "Other", color: "#64748b" },
];

async function seedExpenseCategories() {
  for (const category of EXPENSE_CATEGORIES) {
    await prisma.expenseCategory.upsert({
      where: { slug: slugify(category.name) },
      create: {
        name: category.name,
        slug: slugify(category.name),
        color: category.color,
      },
      update: { color: category.color },
    });
  }
  return prisma.expenseCategory.findMany();
}

const BRANDS = [
  "Apple",
  "Samsung",
  "Xiaomi",
  "Dell",
  "HP",
  "Lenovo",
  "Asus",
  "Sony",
  "Anker",
  "Logitech",
  "JBL",
  "Baseus",
];

async function seedBrands() {
  for (const [index, name] of BRANDS.entries()) {
    await prisma.brand.upsert({
      where: { slug: slugify(name) },
      create: {
        name,
        slug: slugify(name),
        isActive: true,
        description: `${name} products`,
      },
      update: {},
    });
    void index;
  }
  return prisma.brand.findMany();
}

interface CategorySpec {
  name: string;
  children?: CategorySpec[];
}

const CATEGORY_TREE: CategorySpec[] = [
  {
    name: "Electronics",
    children: [
      {
        name: "Computers",
        children: [
          {
            name: "Laptops",
            children: [{ name: "Gaming Laptops" }, { name: "Business Laptops" }],
          },
          { name: "Desktop PCs" },
          { name: "Monitors" },
        ],
      },
      {
        name: "Mobile Phones",
        children: [
          {
            name: "Android",
            children: [{ name: "Samsung Phones" }, { name: "Xiaomi Phones" }],
          },
          { name: "iPhone" },
        ],
      },
      {
        name: "Audio",
        children: [{ name: "Headphones" }, { name: "Speakers" }],
      },
    ],
  },
  {
    name: "Accessories",
    children: [
      { name: "Chargers" },
      { name: "Cables" },
      { name: "Power Banks" },
      { name: "Keyboards & Mice" },
      { name: "Cases & Covers" },
    ],
  },
  {
    name: "Office",
    children: [{ name: "Printers" }, { name: "Stationery" }, { name: "Networking" }],
  },
];

async function seedCategories() {
  const byName = new Map<string, { id: string; path: string }>();
  let sortOrder = 0;

  const walk = async (
    specs: CategorySpec[],
    parent: { id: string; path: string } | null,
    depth: number,
  ) => {
    for (const spec of specs) {
      const slug = slugify(spec.name);
      const created = await prisma.category.upsert({
        where: { slug },
        create: {
          name: spec.name,
          slug,
          parentId: parent?.id ?? null,
          depth,
          path: "/",
          sortOrder: sortOrder++,
          description: `${spec.name} products and equipment`,
        },
        update: { parentId: parent?.id ?? null, depth },
      });

      const path = `${parent ? parent.path : "/"}${created.id}/`;
      await prisma.category.update({ where: { id: created.id }, data: { path } });

      const node = { id: created.id, path };
      byName.set(spec.name, node);

      if (spec.children) await walk(spec.children, node, depth + 1);
    }
  };

  await walk(CATEGORY_TREE, null, 0);
  console.log(`  categories: ${byName.size}`);
  return byName;
}

interface ProductSpec {
  name: string;
  sku: string;
  category: string;
  brand: string;
  cost: number;
  price: number;
  unit?: ProductUnit;
  min?: number;
  isPublic?: boolean;
}

const PRODUCTS: ProductSpec[] = [
  // Phones
  {
    name: "iPhone 15 Pro 256GB",
    sku: "IP15P-256",
    category: "iPhone",
    brand: "Apple",
    cost: 245000,
    price: 285000,
    min: 3,
  },
  {
    name: "iPhone 15 128GB",
    sku: "IP15-128",
    category: "iPhone",
    brand: "Apple",
    cost: 198000,
    price: 230000,
    min: 4,
  },
  {
    name: "iPhone 14 128GB",
    sku: "IP14-128",
    category: "iPhone",
    brand: "Apple",
    cost: 168000,
    price: 195000,
    min: 4,
  },
  {
    name: "Samsung Galaxy S24 Ultra",
    sku: "SGS24U-512",
    category: "Samsung Phones",
    brand: "Samsung",
    cost: 268000,
    price: 312000,
    min: 2,
  },
  {
    name: "Samsung Galaxy S24 256GB",
    sku: "SGS24-256",
    category: "Samsung Phones",
    brand: "Samsung",
    cost: 185000,
    price: 215000,
    min: 3,
  },
  {
    name: "Samsung Galaxy A55 128GB",
    sku: "SGA55-128",
    category: "Samsung Phones",
    brand: "Samsung",
    cost: 92000,
    price: 112000,
    min: 6,
  },
  {
    name: "Xiaomi 14 Ultra",
    sku: "XM14U-512",
    category: "Xiaomi Phones",
    brand: "Xiaomi",
    cost: 172000,
    price: 205000,
    min: 2,
  },
  {
    name: "Redmi Note 13 Pro",
    sku: "RN13P-256",
    category: "Xiaomi Phones",
    brand: "Xiaomi",
    cost: 58000,
    price: 72000,
    min: 8,
  },
  {
    name: "Redmi 13C 128GB",
    sku: "RM13C-128",
    category: "Xiaomi Phones",
    brand: "Xiaomi",
    cost: 28500,
    price: 36500,
    min: 10,
  },

  // Laptops
  {
    name: "MacBook Pro 14 M3",
    sku: "MBP14-M3",
    category: "Business Laptops",
    brand: "Apple",
    cost: 495000,
    price: 572000,
    min: 2,
  },
  {
    name: "MacBook Air 13 M3",
    sku: "MBA13-M3",
    category: "Business Laptops",
    brand: "Apple",
    cost: 335000,
    price: 389000,
    min: 2,
  },
  {
    name: "Dell XPS 15 9530",
    sku: "DXPS15-9530",
    category: "Business Laptops",
    brand: "Dell",
    cost: 388000,
    price: 445000,
    min: 2,
  },
  {
    name: "Dell Latitude 5450",
    sku: "DLAT-5450",
    category: "Business Laptops",
    brand: "Dell",
    cost: 215000,
    price: 252000,
    min: 3,
  },
  {
    name: "HP EliteBook 840 G10",
    sku: "HPEB840-G10",
    category: "Business Laptops",
    brand: "HP",
    cost: 228000,
    price: 268000,
    min: 3,
  },
  {
    name: "Lenovo ThinkPad E14 Gen 5",
    sku: "LTP-E14G5",
    category: "Business Laptops",
    brand: "Lenovo",
    cost: 168000,
    price: 198000,
    min: 4,
  },
  {
    name: "Asus ROG Strix G16",
    sku: "ARSG16-4070",
    category: "Gaming Laptops",
    brand: "Asus",
    cost: 425000,
    price: 498000,
    min: 2,
  },
  {
    name: "Lenovo Legion 5 Pro",
    sku: "LLEG5P-4060",
    category: "Gaming Laptops",
    brand: "Lenovo",
    cost: 372000,
    price: 435000,
    min: 2,
  },
  {
    name: "HP Victus 16 RTX 4050",
    sku: "HPV16-4050",
    category: "Gaming Laptops",
    brand: "HP",
    cost: 245000,
    price: 289000,
    min: 3,
  },

  // Desktops & monitors
  {
    name: "Dell OptiPlex 7010 SFF",
    sku: "DOP-7010",
    category: "Desktop PCs",
    brand: "Dell",
    cost: 142000,
    price: 172000,
    min: 2,
  },
  {
    name: "HP ProDesk 400 G9",
    sku: "HPPD-400G9",
    category: "Desktop PCs",
    brand: "HP",
    cost: 128000,
    price: 156000,
    min: 2,
  },
  {
    name: 'Dell UltraSharp U2724D 27"',
    sku: "DU2724D",
    category: "Monitors",
    brand: "Dell",
    cost: 88000,
    price: 108000,
    min: 3,
  },
  {
    name: 'Samsung Odyssey G5 32"',
    sku: "SOG5-32",
    category: "Monitors",
    brand: "Samsung",
    cost: 76000,
    price: 94000,
    min: 3,
  },
  {
    name: 'Asus ProArt PA248QV 24"',
    sku: "APA248QV",
    category: "Monitors",
    brand: "Asus",
    cost: 52000,
    price: 66000,
    min: 4,
  },

  // Audio
  {
    name: "Sony WH-1000XM5",
    sku: "SWH1000XM5",
    category: "Headphones",
    brand: "Sony",
    cost: 82000,
    price: 99500,
    min: 4,
  },
  {
    name: "Apple AirPods Pro 2",
    sku: "APP-PRO2",
    category: "Headphones",
    brand: "Apple",
    cost: 62000,
    price: 74500,
    min: 5,
  },
  {
    name: "JBL Tune 770NC",
    sku: "JBL-770NC",
    category: "Headphones",
    brand: "JBL",
    cost: 26500,
    price: 34500,
    min: 8,
  },
  {
    name: "JBL Flip 6 Speaker",
    sku: "JBL-FLIP6",
    category: "Speakers",
    brand: "JBL",
    cost: 29500,
    price: 37500,
    min: 6,
  },
  {
    name: "Sony SRS-XB100",
    sku: "SONY-XB100",
    category: "Speakers",
    brand: "Sony",
    cost: 14500,
    price: 19500,
    min: 10,
  },

  // Accessories
  {
    name: "Anker 735 GaNPrime 65W",
    sku: "ANK-735",
    category: "Chargers",
    brand: "Anker",
    cost: 9800,
    price: 13500,
    min: 15,
  },
  {
    name: "Apple 20W USB-C Adapter",
    sku: "APL-20W",
    category: "Chargers",
    brand: "Apple",
    cost: 4800,
    price: 6900,
    min: 20,
  },
  {
    name: "Baseus 100W GaN Charger",
    sku: "BAS-100W",
    category: "Chargers",
    brand: "Baseus",
    cost: 8200,
    price: 11800,
    min: 15,
  },
  {
    name: "Anker USB-C to USB-C 2m",
    sku: "ANK-C2C-2M",
    category: "Cables",
    brand: "Anker",
    cost: 2200,
    price: 3400,
    min: 30,
  },
  {
    name: "Apple Lightning Cable 1m",
    sku: "APL-LTN-1M",
    category: "Cables",
    brand: "Apple",
    cost: 3100,
    price: 4700,
    min: 25,
  },
  {
    name: "Baseus HDMI 2.1 Cable 2m",
    sku: "BAS-HDMI-2M",
    category: "Cables",
    brand: "Baseus",
    cost: 2800,
    price: 4200,
    min: 20,
  },
  {
    name: "Anker PowerCore 20000mAh",
    sku: "ANK-PC20K",
    category: "Power Banks",
    brand: "Anker",
    cost: 12500,
    price: 17500,
    min: 12,
  },
  {
    name: "Xiaomi Power Bank 10000mAh",
    sku: "XM-PB10K",
    category: "Power Banks",
    brand: "Xiaomi",
    cost: 5200,
    price: 7600,
    min: 18,
  },
  {
    name: "Logitech MX Master 3S",
    sku: "LOG-MXM3S",
    category: "Keyboards & Mice",
    brand: "Logitech",
    cost: 26500,
    price: 33500,
    min: 8,
  },
  {
    name: "Logitech MX Keys S",
    sku: "LOG-MXKS",
    category: "Keyboards & Mice",
    brand: "Logitech",
    cost: 29500,
    price: 37000,
    min: 6,
  },
  {
    name: "Logitech K380 Bluetooth",
    sku: "LOG-K380",
    category: "Keyboards & Mice",
    brand: "Logitech",
    cost: 9200,
    price: 12800,
    min: 12,
  },
  {
    name: "Spigen Ultra Hybrid iPhone 15",
    sku: "SPG-UH-IP15",
    category: "Cases & Covers",
    brand: "Apple",
    cost: 2400,
    price: 3900,
    min: 25,
  },

  // Office
  {
    name: "HP LaserJet Pro M404dn",
    sku: "HP-M404DN",
    category: "Printers",
    brand: "HP",
    cost: 78000,
    price: 95000,
    min: 3,
  },
  {
    name: "HP DeskJet 2820e",
    sku: "HP-DJ2820E",
    category: "Printers",
    brand: "HP",
    cost: 18500,
    price: 25500,
    min: 6,
  },
  {
    name: "TP-Link Archer AX53 Router",
    sku: "TPL-AX53",
    category: "Networking",
    brand: "Asus",
    cost: 16500,
    price: 22500,
    min: 8,
  },
  {
    name: "A4 Copy Paper 80gsm (Ream)",
    sku: "PPR-A4-80",
    category: "Stationery",
    brand: "HP",
    cost: 1150,
    price: 1650,
    unit: ProductUnit.PACK,
    min: 40,
  },
];

async function seedProducts(
  categories: Map<string, { id: string; path: string }>,
  brands: { id: string; name: string }[],
  adminId: string,
) {
  const brandByName = new Map(brands.map((b) => [b.name, b.id]));
  const products = [];

  for (const spec of PRODUCTS) {
    const category = categories.get(spec.category);
    const slug = slugify(spec.name);

    const product = await prisma.product.upsert({
      where: { sku: spec.sku },
      create: {
        name: spec.name,
        sku: spec.sku,
        slug,
        barcode: `840${pad(randomInt(1000000, 9999999), 7)}`,
        description: `${spec.name}. Genuine stock with local warranty, boxed and sealed.`,
        categoryId: category?.id ?? null,
        brandId: brandByName.get(spec.brand) ?? null,
        unit: spec.unit ?? ProductUnit.PCS,
        purchaseCost: D(spec.cost),
        sellingPrice: D(spec.price),
        stock: D(0),
        minStock: D(spec.min ?? 5),
        isActive: true,
        isPublic: spec.isPublic ?? chance(0.8),
        createdById: adminId,
      },
      update: {},
    });

    await prisma.productImage.deleteMany({ where: { productId: product.id } });
    await prisma.productImage.createMany({
      data: [0, 1].map((index) => ({
        productId: product.id,
        key: `https://picsum.photos/seed/${spec.sku}-${index}/900/900`,
        alt: spec.name,
        sortOrder: index,
        isPrimary: index === 0,
        width: 900,
        height: 900,
        mimeType: "image/jpeg",
      })),
    });

    products.push(product);
  }

  console.log(`  products: ${products.length}`);
  return products;
}

const VENDORS = [
  { name: "Ali Hassan", company: "Techlink Distributors", city: "Karachi" },
  { name: "Fatima Noor", company: "Skyline Electronics Import", city: "Lahore" },
  { name: "Usman Tariq", company: "Nova Supplies (Pvt) Ltd", city: "Islamabad" },
  { name: "Hira Siddiqui", company: "Gadget House Wholesale", city: "Lahore" },
  { name: "Kamran Malik", company: "Pinnacle IT Trading", city: "Faisalabad" },
  { name: "Zoya Rehman", company: "Orbit Accessories Co.", city: "Karachi" },
];

const CUSTOMERS = [
  { name: "Ahmed Raza", company: "Raza Computers" },
  { name: "Mehwish Anwar", company: "Bright Future School" },
  { name: "Junaid Akhtar", company: null },
  { name: "Sadia Kamal", company: "Kamal Textiles" },
  { name: "Hamza Sheikh", company: "Sheikh & Sons Traders" },
  { name: "Nadia Yousaf", company: "Crescent Clinic" },
  { name: "Imran Qureshi", company: "Qureshi Logistics" },
  { name: "Rabia Farooq", company: null },
  { name: "Tariq Jameel", company: "Jameel Print House" },
  { name: "Areeba Nasir", company: "Nasir Consultancy" },
  { name: "Owais Bhatti", company: null },
  { name: "Shazia Malik", company: "Malik Pharmacy" },
];

async function seedParties() {
  const vendors = [];
  for (const [index, vendor] of VENDORS.entries()) {
    vendors.push(
      await prisma.vendor.create({
        data: {
          name: vendor.name,
          company: vendor.company,
          phone: `+92 3${randomInt(0, 4)}${randomInt(10, 99)} ${randomInt(1000000, 9999999)}`,
          email: `${slugify(vendor.company).slice(0, 18)}@example.com`,
          address: `${randomInt(1, 300)} Industrial Area, ${vendor.city}`,
          notes: index === 0 ? "Primary supplier — 30 day credit terms." : null,
        },
      }),
    );
  }

  const customers = [];
  for (const customer of CUSTOMERS) {
    customers.push(
      await prisma.customer.create({
        data: {
          name: customer.name,
          company: customer.company,
          phone: `+92 3${randomInt(0, 4)}${randomInt(10, 99)} ${randomInt(1000000, 9999999)}`,
          email: `${slugify(customer.name)}@example.com`,
          address: `House ${randomInt(1, 400)}, Block ${pick(["A", "B", "C", "D"])}, ${pick(["Lahore", "Karachi", "Islamabad", "Multan"])}`,
        },
      }),
    );
  }

  console.log(`  vendors: ${vendors.length}, customers: ${customers.length}`);
  return { vendors, customers };
}

// ---------------------------------------------------------------------------

const HISTORY_DAYS = 270;

async function seedTransactions(
  products: {
    id: string;
    purchaseCost: Prisma.Decimal;
    sellingPrice: Prisma.Decimal;
    name: string;
  }[],
  vendors: { id: string }[],
  customers: { id: string }[],
  users: { admin: { id: string }; manager: { id: string }; staff: { id: string } },
  expenseCategories: { id: string; name: string }[],
) {
  const stock = new Map<string, Prisma.Decimal>();
  const lastCost = new Map<string, Prisma.Decimal>();
  for (const product of products) {
    stock.set(product.id, D(0));
    lastCost.set(product.id, product.purchaseCost);
  }

  let purchaseNo = 0;
  let saleNo = 0;
  let invoiceNo = 0;
  let paymentNo = 0;
  let expenseNo = 0;

  const movements: Prisma.StockMovementCreateManyInput[] = [];

  // ---- Opening stock -------------------------------------------------------
  const openingDate = daysAgo(HISTORY_DAYS + 5);
  for (const product of products) {
    const quantity = D(randomInt(6, 40));
    stock.set(product.id, quantity);
    movements.push({
      productId: product.id,
      quantity,
      balanceAfter: quantity,
      unitCost: product.purchaseCost,
      type: "OPENING",
      referenceType: "OPENING",
      reason: "Opening stock",
      userId: users.admin.id,
      createdAt: openingDate,
    });
  }

  // ---- Purchases -----------------------------------------------------------
  const purchaseCount = 46;
  for (let index = 0; index < purchaseCount; index += 1) {
    const date = daysAgo(
      Math.round(HISTORY_DAYS - (index / purchaseCount) * HISTORY_DAYS),
    );
    const vendor = pick(vendors);
    const lineCount = randomInt(2, 6);
    const chosen = new Set<string>();
    const items: {
      productId: string;
      quantity: Prisma.Decimal;
      unitCost: Prisma.Decimal;
      total: Prisma.Decimal;
    }[] = [];

    for (let line = 0; line < lineCount; line += 1) {
      const product = pick(products);
      if (chosen.has(product.id)) continue;
      chosen.add(product.id);

      const quantity = D(randomInt(3, 25));
      // Costs drift a little over time, which is what makes COGS snapshots matter.
      const drift = 1 + (random() - 0.45) * 0.08;
      const unitCost = product.purchaseCost.mul(D(drift.toFixed(4))).toDecimalPlaces(4);
      items.push({
        productId: product.id,
        quantity,
        unitCost,
        total: unitCost.mul(quantity).toDecimalPlaces(2),
      });
    }
    if (items.length === 0) continue;

    const subtotal = items.reduce((acc, item) => acc.add(item.total), D(0));
    const discount = chance(0.3) ? subtotal.mul(D(0.02)).toDecimalPlaces(2) : D(0);
    const tax = D(0);
    const total = subtotal.sub(discount).add(tax).toDecimalPlaces(2);
    const paidRatio = chance(0.6) ? 1 : random() * 0.8;
    const paidAmount = total.mul(D(paidRatio.toFixed(4))).toDecimalPlaces(2);
    const dueAmount = total.sub(paidAmount);

    purchaseNo += 1;
    const purchase = await prisma.purchase.create({
      data: {
        number: `PUR-${pad(purchaseNo)}`,
        vendorId: vendor.id,
        date,
        status: "COMPLETED",
        subtotal,
        discount,
        tax,
        total,
        paidAmount,
        dueAmount,
        paymentStatus: dueAmount.isZero()
          ? "PAID"
          : paidAmount.isZero()
            ? "UNPAID"
            : "PARTIAL",
        createdById: users.manager.id,
        createdAt: date,
        items: {
          create: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            unitCost: item.unitCost,
            total: item.total,
          })),
        },
      },
    });

    for (const item of items) {
      const balance = (stock.get(item.productId) ?? D(0)).add(item.quantity);
      stock.set(item.productId, balance);
      lastCost.set(item.productId, item.unitCost);
      movements.push({
        productId: item.productId,
        quantity: item.quantity,
        balanceAfter: balance,
        unitCost: item.unitCost,
        type: "PURCHASE",
        referenceType: "PURCHASE",
        referenceId: purchase.id,
        reason: `Purchase ${purchase.number}`,
        userId: users.manager.id,
        createdAt: date,
      });
    }

    if (paidAmount.greaterThan(0)) {
      paymentNo += 1;
      await prisma.payment.create({
        data: {
          number: `PAY-${pad(paymentNo)}`,
          direction: "OUTGOING",
          amount: paidAmount,
          method: pick([PaymentMethod.CASH, PaymentMethod.BANK, PaymentMethod.CHEQUE]),
          date,
          vendorId: vendor.id,
          purchaseId: purchase.id,
          reference: `Against ${purchase.number}`,
          createdById: users.manager.id,
          createdAt: date,
        },
      });
    }
  }

  // ---- Sales ---------------------------------------------------------------
  const saleCount = 240;
  for (let index = 0; index < saleCount; index += 1) {
    const date = daysAgo(
      Math.round(HISTORY_DAYS - 10 - (index / saleCount) * (HISTORY_DAYS - 12)),
    );
    const customer = chance(0.85) ? pick(customers) : null;
    const lineCount = randomInt(1, 4);
    const chosen = new Set<string>();

    const items: {
      productId: string;
      quantity: Prisma.Decimal;
      unitPrice: Prisma.Decimal;
      unitCost: Prisma.Decimal;
      discount: Prisma.Decimal;
      total: Prisma.Decimal;
      costTotal: Prisma.Decimal;
    }[] = [];

    for (let line = 0; line < lineCount; line += 1) {
      const product = pick(products);
      if (chosen.has(product.id)) continue;
      const available = stock.get(product.id) ?? D(0);
      if (available.lessThanOrEqualTo(1)) continue;
      chosen.add(product.id);

      const maxQty = Math.min(5, Math.floor(Number(available) - 1));
      if (maxQty < 1) continue;
      const quantity = D(randomInt(1, maxQty));
      const unitPrice = product.sellingPrice;
      const unitCost = lastCost.get(product.id) ?? product.purchaseCost;
      const lineTotal = unitPrice.mul(quantity).toDecimalPlaces(2);
      const discount = chance(0.25) ? lineTotal.mul(D(0.03)).toDecimalPlaces(2) : D(0);

      items.push({
        productId: product.id,
        quantity,
        unitPrice,
        unitCost,
        discount,
        total: lineTotal.sub(discount),
        costTotal: unitCost.mul(quantity).toDecimalPlaces(2),
      });
    }
    if (items.length === 0) continue;

    const subtotal = items.reduce((acc, item) => acc.add(item.total), D(0));
    const discount = D(0);
    const tax = D(0);
    const total = subtotal.toDecimalPlaces(2);
    const cogs = items.reduce((acc, item) => acc.add(item.costTotal), D(0));
    const grossProfit = total.sub(cogs);

    const paidRatio = chance(0.72) ? 1 : random() * 0.9;
    const paidAmount = total.mul(D(paidRatio.toFixed(4))).toDecimalPlaces(2);
    const dueAmount = total.sub(paidAmount);
    const seller = chance(0.5) ? users.staff : users.manager;

    saleNo += 1;
    const sale = await prisma.sale.create({
      data: {
        number: `SAL-${pad(saleNo)}`,
        customerId: customer?.id ?? null,
        date,
        status: "COMPLETED",
        subtotal,
        discount,
        tax,
        total,
        paidAmount,
        dueAmount,
        paymentStatus: dueAmount.isZero()
          ? "PAID"
          : paidAmount.isZero()
            ? "UNPAID"
            : "PARTIAL",
        cogs,
        grossProfit,
        createdById: seller.id,
        createdAt: date,
        items: {
          create: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            unitCost: item.unitCost,
            discount: item.discount,
            total: item.total,
            costTotal: item.costTotal,
          })),
        },
      },
    });

    for (const item of items) {
      const balance = (stock.get(item.productId) ?? D(0)).sub(item.quantity);
      stock.set(item.productId, balance);
      movements.push({
        productId: item.productId,
        quantity: item.quantity.neg(),
        balanceAfter: balance,
        unitCost: item.unitCost,
        type: "SALE",
        referenceType: "SALE",
        referenceId: sale.id,
        reason: `Sale ${sale.number}`,
        userId: seller.id,
        createdAt: date,
      });
    }

    if (customer) {
      invoiceNo += 1;
      const dueDate = new Date(date);
      dueDate.setDate(dueDate.getDate() + 14);
      const invoice = await prisma.invoice.create({
        data: {
          number: `INV-${pad(invoiceNo)}`,
          saleId: sale.id,
          customerId: customer.id,
          issueDate: date,
          dueDate,
          status: dueAmount.isZero()
            ? "PAID"
            : paidAmount.greaterThan(0)
              ? "PARTIAL"
              : dueDate < new Date()
                ? "OVERDUE"
                : "SENT",
          subtotal,
          discount,
          tax,
          total,
          paidAmount,
          dueAmount,
          createdAt: date,
        },
      });

      if (paidAmount.greaterThan(0)) {
        paymentNo += 1;
        await prisma.payment.create({
          data: {
            number: `PAY-${pad(paymentNo)}`,
            direction: "INCOMING",
            amount: paidAmount,
            method: pick([
              PaymentMethod.CASH,
              PaymentMethod.CASH,
              PaymentMethod.BANK,
              PaymentMethod.CARD,
            ]),
            date,
            customerId: customer.id,
            saleId: sale.id,
            invoiceId: invoice.id,
            reference: `Against ${sale.number}`,
            createdById: seller.id,
            createdAt: date,
          },
        });
      }
    } else if (paidAmount.greaterThan(0)) {
      paymentNo += 1;
      await prisma.payment.create({
        data: {
          number: `PAY-${pad(paymentNo)}`,
          direction: "INCOMING",
          amount: paidAmount,
          method: PaymentMethod.CASH,
          date,
          saleId: sale.id,
          reference: `Walk-in ${sale.number}`,
          createdById: seller.id,
          createdAt: date,
        },
      });
    }
  }

  // ---- A few adjustments ---------------------------------------------------
  for (let index = 0; index < 14; index += 1) {
    const product = pick(products);
    const date = daysAgo(randomInt(5, HISTORY_DAYS - 20));
    const damaged = chance(0.5);
    const quantity = damaged ? D(-randomInt(1, 3)) : D(randomInt(1, 4));
    const current = stock.get(product.id) ?? D(0);
    if (current.add(quantity).lessThan(0)) continue;
    const balance = current.add(quantity);
    stock.set(product.id, balance);
    movements.push({
      productId: product.id,
      quantity,
      balanceAfter: balance,
      unitCost: lastCost.get(product.id) ?? product.purchaseCost,
      type: damaged ? "DAMAGED" : "ADJUSTMENT",
      referenceType: "ADJUSTMENT",
      reason: damaged ? "Damaged during handling" : "Stock count correction",
      userId: users.manager.id,
      createdAt: date,
    });
  }

  movements.sort(
    (a, b) => (a.createdAt as Date).getTime() - (b.createdAt as Date).getTime(),
  );
  await prisma.stockMovement.createMany({ data: movements });

  for (const [productId, quantity] of stock) {
    await prisma.product.update({
      where: { id: productId },
      data: { stock: quantity },
    });
  }

  // ---- Expenses ------------------------------------------------------------
  const expenseTemplates = [
    {
      title: "Shop rent",
      category: "Rent",
      amount: [185000, 185000] as const,
      monthly: true,
    },
    {
      title: "Electricity bill",
      category: "Electricity",
      amount: [38000, 92000] as const,
      monthly: true,
    },
    {
      title: "Fibre internet",
      category: "Internet",
      amount: [12000, 12000] as const,
      monthly: true,
    },
    {
      title: "Staff salaries",
      category: "Salaries",
      amount: [420000, 465000] as const,
      monthly: true,
    },
    {
      title: "Delivery & fuel",
      category: "Transport",
      amount: [18000, 46000] as const,
      monthly: true,
    },
    {
      title: "Social media ads",
      category: "Marketing",
      amount: [15000, 60000] as const,
      monthly: false,
    },
    {
      title: "AC servicing",
      category: "Maintenance",
      amount: [8000, 22000] as const,
      monthly: false,
    },
    {
      title: "Packaging material",
      category: "Other",
      amount: [6000, 18000] as const,
      monthly: false,
    },
  ];

  const categoryByName = new Map(expenseCategories.map((c) => [c.name, c.id]));
  const months = Math.ceil(HISTORY_DAYS / 30);

  for (let month = months; month >= 0; month -= 1) {
    for (const template of expenseTemplates) {
      if (!template.monthly && !chance(0.5)) continue;
      // Always in the past, so the current partial month has expenses too.
      const date = daysAgo(month * 30 + randomInt(0, 12));
      expenseNo += 1;
      await prisma.expense.create({
        data: {
          number: `EXP-${pad(expenseNo)}`,
          title: template.title,
          categoryId: categoryByName.get(template.category) ?? null,
          amount: D(randomInt(template.amount[0], template.amount[1])),
          method: pick([PaymentMethod.CASH, PaymentMethod.BANK]),
          date,
          description: `${template.title} for ${date.toLocaleString("en-GB", { month: "long", year: "numeric" })}`,
          createdById: users.manager.id,
          createdAt: date,
        },
      });
    }
  }

  await prisma.sequence.createMany({
    data: [
      { key: "purchase", value: purchaseNo },
      { key: "sale", value: saleNo },
      { key: "invoice", value: invoiceNo },
      { key: "payment", value: paymentNo },
      { key: "expense", value: expenseNo },
    ],
    skipDuplicates: true,
  });

  console.log(
    `  purchases: ${purchaseNo}, sales: ${saleNo}, invoices: ${invoiceNo}, payments: ${paymentNo}, expenses: ${expenseNo}, movements: ${movements.length}`,
  );
}

async function seedSavedFilters(
  adminId: string,
  categories: Map<string, { id: string }>,
) {
  const electronics = categories.get("Electronics");

  const filters = [
    {
      name: "Low stock",
      filter: {
        type: "group",
        match: "ALL",
        rules: [{ type: "condition", field: "stock", operator: "low_stock" }],
      },
      isShared: true,
    },
    {
      name: "Out of stock",
      filter: {
        type: "group",
        match: "ALL",
        rules: [{ type: "condition", field: "stock", operator: "out_of_stock" }],
      },
      isShared: true,
    },
    {
      name: "Public products",
      filter: {
        type: "group",
        match: "ALL",
        rules: [{ type: "condition", field: "isPublic", operator: "is_true" }],
      },
      isShared: true,
    },
    {
      name: "Premium phones over 150k",
      filter: {
        type: "group",
        match: "ALL",
        rules: [
          { type: "condition", field: "sellingPrice", operator: "gt", value: 150000 },
          {
            type: "group",
            match: "ANY",
            rules: [{ type: "condition", field: "brandId", operator: "is", value: "" }],
          },
        ],
      },
      isShared: false,
    },
    {
      name: "Electronics in stock",
      filter: {
        type: "group",
        match: "ALL",
        rules: [
          ...(electronics
            ? [
                {
                  type: "condition",
                  field: "categoryId",
                  operator: "descendant_of",
                  value: electronics.id,
                },
              ]
            : []),
          { type: "condition", field: "stock", operator: "in_stock" },
        ],
      },
      isShared: true,
    },
  ];

  for (const entry of filters) {
    // The premium-phones example needs a real brand to be useful; drop it if not.
    if (entry.name.startsWith("Premium")) continue;
    await prisma.savedFilter.create({
      data: {
        name: entry.name,
        module: "products",
        filter: entry.filter as Prisma.InputJsonValue,
        isShared: entry.isShared,
        userId: adminId,
      },
    });
  }
}

async function reset() {
  // Order matters: children first.
  await prisma.$transaction([
    prisma.auditLog.deleteMany(),
    prisma.payment.deleteMany(),
    prisma.invoice.deleteMany(),
    prisma.saleItem.deleteMany(),
    prisma.sale.deleteMany(),
    prisma.purchaseItem.deleteMany(),
    prisma.purchase.deleteMany(),
    prisma.stockMovement.deleteMany(),
    prisma.productImage.deleteMany(),
    prisma.product.deleteMany(),
    prisma.category.deleteMany(),
    prisma.brand.deleteMany(),
    prisma.expense.deleteMany(),
    prisma.expenseCategory.deleteMany(),
    prisma.customer.deleteMany(),
    prisma.vendor.deleteMany(),
    prisma.savedFilter.deleteMany(),
    prisma.session.deleteMany(),
    prisma.sequence.deleteMany(),
  ]);
}

async function main() {
  console.log("Seeding StockSync…");
  await reset();

  await seedPermissions();
  const users = await seedUsers();
  await seedSettings();
  const expenseCategories = await seedExpenseCategories();
  const brands = await seedBrands();
  const categories = await seedCategories();
  const products = await seedProducts(categories, brands, users.admin.id);
  const { vendors, customers } = await seedParties();
  await seedTransactions(products, vendors, customers, users, expenseCategories);
  await seedSavedFilters(users.admin.id, categories);

  console.log("\nDone. Sign in with:");
  console.log(
    `  admin   ${process.env.SEED_ADMIN_EMAIL ?? "admin@stocksync.app"} / ${process.env.SEED_ADMIN_PASSWORD ?? "Admin@12345"}`,
  );
  console.log("  manager manager@stocksync.app / Manager@12345");
  console.log("  staff   staff@stocksync.app / Staff@12345");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
