import type { Database } from "./types";
import {
  canAssignRole,
  canDeleteStaffMember,
  canManageEnterprise,
  type StaffRole,
} from "@/lib/enterprise-access";

type TableName = keyof Database["public"]["Tables"];
type AppRole = Database["public"]["Enums"]["app_role"];

export interface DemoAccount {
  id: string;
  email: string;
  password: string;
  full_name: string;
  role: AppRole;
  enterprise_id: string | null;
}

const DB_STORAGE_KEY = "clean-control-local-demo-db-v1";
const SESSION_STORAGE_KEY = "clean-control-local-demo-session-v1";

const ENT_1 = "11111111-1111-4111-8111-111111111101";
const ENT_2 = "11111111-1111-4111-8111-111111111102";

const USER_SUPER = "22222222-2222-4222-8222-222222222201";
const USER_ADMIN = "22222222-2222-4222-8222-222222222202";
const USER_DRIVER = "22222222-2222-4222-8222-222222222203";
const USER_WASHER = "22222222-2222-4222-8222-222222222204";
const USER_PACKER = "22222222-2222-4222-8222-222222222205";
const USER_ADMIN_2 = "22222222-2222-4222-8222-222222222206";

const TARIFF_STD = "33333333-3333-4333-8333-333333333301";
const TARIFF_WOOL = "33333333-3333-4333-8333-333333333302";
const TARIFF_EXP = "33333333-3333-4333-8333-333333333303";
const TARIFF_STD_2 = "33333333-3333-4333-8333-333333333304";

const ORD_1 = "44444444-4444-4444-8444-444444444401";
const ORD_2 = "44444444-4444-4444-8444-444444444402";
const ORD_3 = "44444444-4444-4444-8444-444444444403";
const ORD_4 = "44444444-4444-4444-8444-444444444404";
const ORD_5 = "44444444-4444-4444-8444-444444444405";

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: USER_SUPER,
    email: "super@washmaster.local",
    password: "123456",
    full_name: "Алексей (Супер-админ)",
    role: "super_admin",
    enterprise_id: ENT_1,
  },
  {
    id: USER_ADMIN,
    email: "admin@washmaster.local",
    password: "123456",
    full_name: "Мария (Владелец)",
    role: "admin",
    enterprise_id: ENT_1,
  },
  {
    id: USER_DRIVER,
    email: "driver@washmaster.local",
    password: "123456",
    full_name: "Дмитрий (Водитель)",
    role: "driver",
    enterprise_id: ENT_1,
  },
  {
    id: USER_WASHER,
    email: "washer@washmaster.local",
    password: "123456",
    full_name: "Ерлан (Стирщик)",
    role: "washer",
    enterprise_id: ENT_1,
  },
  {
    id: USER_PACKER,
    email: "packer@washmaster.local",
    password: "123456",
    full_name: "Анна (Упаковщик)",
    role: "packer",
    enterprise_id: ENT_1,
  },
];

interface DemoDb {
  accounts: DemoAccount[];
  enterprises: Database["public"]["Tables"]["enterprises"]["Row"][];
  profiles: Database["public"]["Tables"]["profiles"]["Row"][];
  user_roles: Database["public"]["Tables"]["user_roles"]["Row"][];
  tariffs: Database["public"]["Tables"]["tariffs"]["Row"][];
  settings: Database["public"]["Tables"]["settings"]["Row"][];
  orders: Database["public"]["Tables"]["orders"]["Row"][];
  carpets: Database["public"]["Tables"]["carpets"]["Row"][];
  order_services: Database["public"]["Tables"]["order_services"]["Row"][];
  nextOrderNo: number;
}

function isoHoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600_000).toISOString();
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function createInitialDb(): DemoDb {
  const now = isoHoursAgo(0);
  const allAccounts: DemoAccount[] = [
    ...DEMO_ACCOUNTS,
    {
      id: USER_ADMIN_2,
      email: "admin2@washmaster.local",
      password: "123456",
      full_name: "Тимур (Владелец Юг)",
      role: "admin",
      enterprise_id: ENT_2,
    },
  ];

  return {
    accounts: allAccounts,
    enterprises: [
      {
        id: ENT_1,
        name: "WASH МАСТЕР — Центральный",
        created_by: USER_SUPER,
        created_at: isoHoursAgo(240),
        updated_at: isoHoursAgo(240),
      },
      {
        id: ENT_2,
        name: "WASH МАСТЕР — Филиал Юг",
        created_by: USER_SUPER,
        created_at: isoHoursAgo(120),
        updated_at: isoHoursAgo(120),
      },
    ],
    profiles: allAccounts.map((a) => ({
      id: a.id,
      email: a.email,
      full_name: a.full_name,
      enterprise_id: a.enterprise_id,
      created_at: isoHoursAgo(100),
    })),
    user_roles: allAccounts.map((a, idx) => ({
      id: `99999999-9999-4999-8999-99999999990${idx + 1}`,
      user_id: a.id,
      role: a.role,
    })),
    tariffs: [
      {
        id: TARIFF_STD,
        enterprise_id: ENT_1,
        name: "Стандарт",
        price_per_m2: 1500,
        is_active: true,
        created_at: isoHoursAgo(200),
        updated_at: isoHoursAgo(200),
      },
      {
        id: TARIFF_WOOL,
        enterprise_id: ENT_1,
        name: "Шерсть / Деликатный",
        price_per_m2: 2200,
        is_active: true,
        created_at: isoHoursAgo(200),
        updated_at: isoHoursAgo(200),
      },
      {
        id: TARIFF_EXP,
        enterprise_id: ENT_1,
        name: "Экспресс (24ч)",
        price_per_m2: 2500,
        is_active: true,
        created_at: isoHoursAgo(200),
        updated_at: isoHoursAgo(200),
      },
      {
        id: TARIFF_STD_2,
        enterprise_id: ENT_2,
        name: "Стандарт",
        price_per_m2: 1600,
        is_active: true,
        created_at: isoHoursAgo(100),
        updated_at: isoHoursAgo(100),
      },
    ],
    settings: [
      {
        enterprise_id: ENT_1,
        key: "price_per_m2",
        value: 1500,
        updated_at: now,
      },
      {
        enterprise_id: ENT_2,
        key: "price_per_m2",
        value: 1600,
        updated_at: now,
      },
    ],
    orders: [
      {
        id: ORD_1,
        order_no: 101,
        enterprise_id: ENT_1,
        client_name: "Айгуль Нурланова",
        client_phone: "+7 701 555 12 34",
        address: "ул. Абая 44, кв. 18",
        carpet_count: 2,
        sizes: "2×3, 1.5×2",
        status: "new",
        tariff_id: TARIFF_STD,
        total_price: 13500,
        payment_method: "kaspi",
        self_pickup: false,
        scheduled_date: todayStr(),
        comment: "Домофон 18, позвонить за 20 минут",
        note: "",
        created_by: USER_ADMIN,
        driver_id: null,
        washer_id: null,
        accepted_at: null,
        at_washer_at: null,
        ready_at: null,
        return_accepted_at: null,
        delivered_at: null,
        closed_at: null,
        created_at: isoHoursAgo(2),
        updated_at: isoHoursAgo(2),
      },
      {
        id: ORD_2,
        order_no: 102,
        enterprise_id: ENT_1,
        client_name: "Сергей Петров",
        client_phone: "+7 777 234 56 78",
        address: "пр. Достык 105, кв. 42",
        carpet_count: 2,
        sizes: "2×3, 2×2.5",
        status: "at_washer",
        tariff_id: TARIFF_WOOL,
        total_price: 24200,
        payment_method: "cash",
        self_pickup: false,
        scheduled_date: todayStr(),
        comment: "Есть пятно от кофе на большом ковре",
        note: "",
        created_by: USER_ADMIN,
        driver_id: USER_DRIVER,
        washer_id: USER_WASHER,
        accepted_at: isoHoursAgo(10),
        at_washer_at: isoHoursAgo(6),
        ready_at: null,
        return_accepted_at: null,
        delivered_at: null,
        closed_at: null,
        created_at: isoHoursAgo(12),
        updated_at: isoHoursAgo(6),
      },
      {
        id: ORD_3,
        order_no: 103,
        enterprise_id: ENT_1,
        client_name: "Динара Касымова",
        client_phone: "+7 702 888 99 00",
        address: "мкр. Самал-2, д. 12, кв. 7",
        carpet_count: 1,
        sizes: "3×4",
        status: "packing",
        tariff_id: TARIFF_STD,
        total_price: 18000,
        payment_method: "kaspi",
        self_pickup: false,
        scheduled_date: todayStr(),
        comment: "",
        note: "",
        created_by: USER_ADMIN,
        driver_id: USER_DRIVER,
        washer_id: USER_WASHER,
        accepted_at: isoHoursAgo(26),
        at_washer_at: isoHoursAgo(20),
        ready_at: null,
        return_accepted_at: null,
        delivered_at: null,
        closed_at: null,
        created_at: isoHoursAgo(30),
        updated_at: isoHoursAgo(3),
      },
      {
        id: ORD_4,
        order_no: 104,
        enterprise_id: ENT_1,
        client_name: "Марат Исаев",
        client_phone: "+7 705 321 43 21",
        address: "ул. Тимирязева 28, кв. 5",
        carpet_count: 1,
        sizes: "2×3",
        status: "ready",
        tariff_id: TARIFF_EXP,
        total_price: 15000,
        payment_method: "card",
        self_pickup: false,
        scheduled_date: todayStr(),
        comment: "Доставка после 18:00",
        note: "",
        created_by: USER_ADMIN,
        driver_id: USER_DRIVER,
        washer_id: USER_WASHER,
        accepted_at: isoHoursAgo(36),
        at_washer_at: isoHoursAgo(30),
        ready_at: isoHoursAgo(1),
        return_accepted_at: null,
        delivered_at: null,
        closed_at: null,
        created_at: isoHoursAgo(40),
        updated_at: isoHoursAgo(1),
      },
      {
        id: ORD_5,
        order_no: 105,
        enterprise_id: ENT_1,
        client_name: "Ольга Смирнова",
        client_phone: "+7 707 111 22 33",
        address: "ул. Толе би 71, кв. 14",
        carpet_count: 1,
        sizes: "2×3",
        status: "delivered",
        tariff_id: TARIFF_STD,
        total_price: 10500,
        payment_method: "kaspi",
        self_pickup: false,
        scheduled_date: todayStr(),
        comment: "",
        note: "Оплачено Kaspi QR",
        created_by: USER_ADMIN,
        driver_id: USER_DRIVER,
        washer_id: USER_WASHER,
        accepted_at: isoHoursAgo(50),
        at_washer_at: isoHoursAgo(44),
        ready_at: isoHoursAgo(18),
        return_accepted_at: isoHoursAgo(5),
        delivered_at: isoHoursAgo(2),
        closed_at: null,
        created_at: isoHoursAgo(55),
        updated_at: isoHoursAgo(2),
      },
    ],
    carpets: [
      {
        id: "55555555-5555-4555-8555-555555555501",
        order_id: ORD_2,
        code: "CC-102-1",
        label: "Ковёр 1 (гостиная)",
        width: 2,
        length: 3,
        real_width: 2,
        real_length: 3,
        area: 6,
        price: 13200,
        price_locked: false,
        is_extra: false,
        status: "in_progress",
        master_id: USER_WASHER,
        started_at: isoHoursAgo(5),
        finished_at: null,
        returned_at: null,
        mismatch_at: null,
        mismatch_by: null,
        mismatch_reason: "",
        created_at: isoHoursAgo(10),
      },
      {
        id: "55555555-5555-4555-8555-555555555502",
        order_id: ORD_2,
        code: "CC-102-2",
        label: "Ковёр 2 (спальня)",
        width: 2,
        length: 2.5,
        real_width: 0,
        real_length: 0,
        area: 5,
        price: 11000,
        price_locked: false,
        is_extra: false,
        status: "accepted",
        master_id: null,
        started_at: null,
        finished_at: null,
        returned_at: null,
        mismatch_at: null,
        mismatch_by: null,
        mismatch_reason: "",
        created_at: isoHoursAgo(10),
      },
      {
        id: "55555555-5555-4555-8555-555555555503",
        order_id: ORD_3,
        code: "CC-103-1",
        label: "Ковёр 1 (большой)",
        width: 3,
        length: 4,
        real_width: 3,
        real_length: 4,
        area: 12,
        price: 18000,
        price_locked: false,
        is_extra: false,
        status: "cleaned",
        master_id: USER_WASHER,
        started_at: isoHoursAgo(18),
        finished_at: isoHoursAgo(4),
        returned_at: null,
        mismatch_at: null,
        mismatch_by: null,
        mismatch_reason: "",
        created_at: isoHoursAgo(26),
      },
      {
        id: "55555555-5555-4555-8555-555555555504",
        order_id: ORD_4,
        code: "CC-104-1",
        label: "Ковёр 1",
        width: 2,
        length: 3,
        real_width: 2,
        real_length: 3,
        area: 6,
        price: 15000,
        price_locked: false,
        is_extra: false,
        status: "cleaned",
        master_id: USER_WASHER,
        started_at: isoHoursAgo(28),
        finished_at: isoHoursAgo(10),
        returned_at: null,
        mismatch_at: null,
        mismatch_by: null,
        mismatch_reason: "",
        created_at: isoHoursAgo(36),
      },
      {
        id: "55555555-5555-4555-8555-555555555505",
        order_id: ORD_5,
        code: "CC-105-1",
        label: "Ковёр 1",
        width: 2,
        length: 3,
        real_width: 2,
        real_length: 3,
        area: 6,
        price: 9000,
        price_locked: false,
        is_extra: false,
        status: "returned",
        master_id: USER_WASHER,
        started_at: isoHoursAgo(40),
        finished_at: isoHoursAgo(20),
        returned_at: isoHoursAgo(2),
        mismatch_at: null,
        mismatch_by: null,
        mismatch_reason: "",
        created_at: isoHoursAgo(50),
      },
    ],
    order_services: [
      {
        id: "66666666-6666-4666-8666-666666666601",
        order_id: ORD_5,
        carpet_id: "55555555-5555-4555-8555-555555555505",
        title: "Выведение пятен",
        price: 1500,
        created_by: USER_WASHER,
        created_at: isoHoursAgo(25),
      },
    ],
    nextOrderNo: 106,
  };
}

let memoryDb: DemoDb | null = null;

function loadDb(): DemoDb {
  if (typeof window === "undefined") {
    if (!memoryDb) memoryDb = createInitialDb();
    return memoryDb;
  }
  try {
    const raw = window.localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoDb;
      let changed = false;
      for (const ent of parsed.enterprises ?? []) {
        if (ent.name.includes("Clean Контроль") || ent.name.includes("Fresh Ворс")) {
          ent.name = ent.name
            .replaceAll("Clean Контроль", "WASH МАСТЕР")
            .replaceAll("Fresh Ворс", "WASH МАСТЕР");
          changed = true;
        }
      }
      for (const acc of parsed.accounts ?? []) {
        if (acc.email.endsWith("@clean.local") || acc.email.endsWith("@freshvors.local")) {
          acc.email = acc.email
            .replace("@clean.local", "@washmaster.local")
            .replace("@freshvors.local", "@washmaster.local");
          changed = true;
        }
      }
      for (const prof of parsed.profiles ?? []) {
        if (prof.email.endsWith("@clean.local") || prof.email.endsWith("@freshvors.local")) {
          prof.email = prof.email
            .replace("@clean.local", "@washmaster.local")
            .replace("@freshvors.local", "@washmaster.local");
          changed = true;
        }
      }
      if (changed) {
        window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(parsed));
      }
      return parsed;
    }
  } catch {
    // ignore corrupted storage
  }
  const initial = createInitialDb();
  window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

function saveDb(db: DemoDb) {
  if (typeof window === "undefined") {
    memoryDb = db;
    return;
  }
  window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
}

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function makeSession(account: DemoAccount) {
  const user = {
    id: account.id,
    email: account.email,
    user_metadata: { full_name: account.full_name },
    app_metadata: {},
    aud: "authenticated",
    created_at: new Date().toISOString(),
  };
  return {
    access_token: `demo.${account.id}.token`,
    refresh_token: `demo-refresh-${account.id}`,
    token_type: "bearer",
    expires_in: 3600,
    user,
  };
}

function loadSession() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(session: ReturnType<typeof makeSession> | null) {
  if (typeof window === "undefined") return;
  if (!session) {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } else {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  }
}

type AuthListener = (event: string, session: any) => void;
const authListeners = new Set<AuthListener>();

function emitAuth(event: string, session: any) {
  for (const fn of authListeners) {
    try {
      fn(event, session);
    } catch {
      // ignore listener error
    }
  }
}

function applyRowDefaults(table: TableName, row: any, db: DemoDb): any {
  const now = new Date().toISOString();
  const base: any = { ...row };
  if (!base.id && table !== "settings") base.id = makeUuid();
  if (!base.created_at && table !== "user_roles" && table !== "settings") base.created_at = now;
  if ((table === "orders" || table === "tariffs" || table === "enterprises" || table === "settings") && !base.updated_at) {
    base.updated_at = now;
  }
  if (table === "orders") {
    if (base.order_no == null) {
      base.order_no = db.nextOrderNo++;
    }
    base.address ??= "";
    base.carpet_count ??= 1;
    base.client_name ??= "";
    base.client_phone ??= "";
    base.comment ??= "";
    base.note ??= "";
    base.payment_method ??= "cash";
    base.scheduled_date ??= todayStr();
    base.self_pickup ??= false;
    base.sizes ??= "";
    base.status ??= "new";
    base.total_price ??= 0;
  }
  if (table === "carpets") {
    base.area ??= Number(base.width ?? 0) * Number(base.length ?? 0);
    base.code ??= `CC-${Math.floor(1000 + Math.random() * 9000)}`;
    base.is_extra ??= false;
    base.label ??= "Ковёр";
    base.length ??= 0;
    base.width ??= 0;
    base.real_length ??= 0;
    base.real_width ??= 0;
    base.price ??= 0;
    base.price_locked ??= false;
    base.mismatch_reason ??= "";
    base.status ??= "accepted";
  }
  if (table === "tariffs") {
    base.is_active ??= true;
    base.price_per_m2 ??= 1500;
  }
  return base;
}

class LocalQueryBuilder {
  private table: TableName;
  private op: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  private payload: any = null;
  private filters: Array<(row: any) => boolean> = [];
  private orderBy: Array<{ col: string; ascending: boolean }> = [];
  private wantSingle: "single" | "maybeSingle" | null = null;
  private countOnly = false;
  private limitCount: number | null = null;

  constructor(table: TableName) {
    this.table = table;
  }

  select(_cols?: string, opts?: { count?: "exact"; head?: boolean }) {
    if (opts?.head && opts?.count === "exact") {
      this.countOnly = true;
    }
    return this;
  }

  insert(values: any) {
    this.op = "insert";
    this.payload = values;
    return this;
  }

  update(values: any) {
    this.op = "update";
    this.payload = values;
    return this;
  }

  upsert(values: any) {
    this.op = "upsert";
    this.payload = values;
    return this;
  }

  delete() {
    this.op = "delete";
    return this;
  }

  eq(col: string, val: any) {
    this.filters.push((row) => row[col] === val);
    return this;
  }

  neq(col: string, val: any) {
    this.filters.push((row) => row[col] !== val);
    return this;
  }

  in(col: string, vals: any[]) {
    const set = new Set(vals);
    this.filters.push((row) => set.has(row[col]));
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orderBy.push({ col, ascending: opts?.ascending ?? true });
    return this;
  }

  limit(n: number) {
    this.limitCount = n;
    return this;
  }

  single() {
    this.wantSingle = "single";
    return this;
  }

  maybeSingle() {
    this.wantSingle = "maybeSingle";
    return this;
  }

  private execute() {
    const db = loadDb();
    const list = (db[this.table] as any[]) ?? [];

    const matches = (row: any) => this.filters.every((f) => f(row));

    let resultRows: any[] = [];

    if (this.op === "select") {
      resultRows = list.filter(matches).map((r) => ({ ...r }));
    } else if (this.op === "insert") {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload];
      const inserted = items.map((item) => applyRowDefaults(this.table, item, db));
      list.push(...inserted);
      saveDb(db);
      resultRows = inserted.map((r) => ({ ...r }));
    } else if (this.op === "upsert") {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload];
      const out: any[] = [];
      for (const item of items) {
        const keyCol = this.table === "settings" ? "key" : "id";
        const idx = list.findIndex((r) => r[keyCol] === item[keyCol] && (this.table !== "settings" || r.enterprise_id === item.enterprise_id));
        if (idx >= 0) {
          list[idx] = { ...list[idx], ...item, updated_at: new Date().toISOString() };
          out.push({ ...list[idx] });
        } else {
          const created = applyRowDefaults(this.table, item, db);
          list.push(created);
          out.push({ ...created });
        }
      }
      saveDb(db);
      resultRows = out;
    } else if (this.op === "update") {
      const updated: any[] = [];
      for (let i = 0; i < list.length; i++) {
        if (matches(list[i])) {
          list[i] = { ...list[i], ...this.payload };
          if (this.table === "orders" || this.table === "tariffs" || this.table === "enterprises") {
            list[i].updated_at = new Date().toISOString();
          }
          updated.push({ ...list[i] });
        }
      }
      saveDb(db);
      resultRows = updated;
    } else if (this.op === "delete") {
      const kept: any[] = [];
      for (const row of list) {
        if (matches(row)) {
          resultRows.push({ ...row });
        } else {
          kept.push(row);
        }
      }
      (db as any)[this.table] = kept;
      saveDb(db);
    }

    if (this.orderBy.length > 0) {
      resultRows.sort((a, b) => {
        for (const { col, ascending } of this.orderBy) {
          const av = a[col];
          const bv = b[col];
          if (av === bv) continue;
          if (av == null) return ascending ? -1 : 1;
          if (bv == null) return ascending ? 1 : -1;
          const cmp = av < bv ? -1 : 1;
          return ascending ? cmp : -cmp;
        }
        return 0;
      });
    }

    if (this.limitCount != null) {
      resultRows = resultRows.slice(0, this.limitCount);
    }

    if (this.countOnly) {
      return { data: null, count: resultRows.length, error: null };
    }

    if (this.wantSingle === "single") {
      if (resultRows.length === 0) {
        return { data: null, error: { message: "Запись не найдена" } };
      }
      return { data: resultRows[0], error: null };
    }

    if (this.wantSingle === "maybeSingle") {
      return { data: resultRows[0] ?? null, error: null };
    }

    return { data: resultRows, error: null };
  }

  then(onFulfilled?: (val: any) => any, onRejected?: (err: any) => any) {
    return Promise.resolve(this.execute()).then(onFulfilled, onRejected);
  }
}

export function createLocalDemoSupabaseClient() {
  return {
    from(table: TableName) {
      return new LocalQueryBuilder(table);
    },
    async rpc(fn: string, args?: Record<string, any>) {
      const db = loadDb();
      const session = loadSession();
      const uid = args?.["_user_id"] ?? session?.user?.id;
      if (fn === "has_role") {
        const has = db.user_roles.some((r) => r.user_id === uid && r.role === args?.["_role"]);
        return { data: has, error: null };
      }
      if (fn === "is_super_admin") {
        const has = db.user_roles.some((r) => r.user_id === uid && r.role === "super_admin");
        return { data: has, error: null };
      }
      if (fn === "current_enterprise_id") {
        const p = db.profiles.find((x) => x.id === uid);
        return { data: p?.enterprise_id ?? null, error: null };
      }
      return { data: null, error: null };
    },
    auth: {
      async getSession() {
        return { data: { session: loadSession() }, error: null };
      },
      async getUser() {
        const session = loadSession();
        return { data: { user: session?.user ?? null }, error: null };
      },
      async signInWithPassword({ email, password }: { email: string; password: string }) {
        const db = loadDb();
        const acc = db.accounts.find(
          (a) => a.email.toLowerCase() === email.trim().toLowerCase() && a.password === password,
        );
        if (!acc) {
          return { data: { user: null, session: null }, error: { message: "Неверный email или пароль" } };
        }
        const session = makeSession(acc);
        saveSession(session);
        emitAuth("SIGNED_IN", session);
        return { data: { user: session.user, session }, error: null };
      },
      async signUp({ email, password, options }: { email: string; password: string; options?: any }) {
        const db = loadDb();
        if (db.accounts.some((a) => a.email.toLowerCase() === email.trim().toLowerCase())) {
          return { data: { user: null, session: null }, error: { message: "Пользователь с таким email уже существует" } };
        }
        const id = makeUuid();
        const fullName = options?.data?.full_name || email;
        const acc: DemoAccount = {
          id,
          email: email.trim(),
          password,
          full_name: fullName,
          role: "admin",
          enterprise_id: ENT_1,
        };
        db.accounts.push(acc);
        db.profiles.push({
          id,
          email: acc.email,
          full_name: fullName,
          enterprise_id: ENT_1,
          created_at: new Date().toISOString(),
        });
        db.user_roles.push({ id: makeUuid(), user_id: id, role: "admin" });
        saveDb(db);
        const session = makeSession(acc);
        saveSession(session);
        emitAuth("SIGNED_IN", session);
        return { data: { user: session.user, session }, error: null };
      },
      async signOut() {
        saveSession(null);
        emitAuth("SIGNED_OUT", null);
        return { error: null };
      },
      onAuthStateChange(cb: AuthListener) {
        authListeners.add(cb);
        return {
          data: {
            subscription: {
              unsubscribe() {
                authListeners.delete(cb);
              },
            },
          },
        };
      },
    },
  };
}

function getCallerRole(db: DemoDb, userId: string | undefined): StaffRole | null {
  if (!userId) return null;
  const roles = db.user_roles.filter((r) => r.user_id === userId).map((r) => r.role as StaffRole);
  if (roles.includes("super_admin")) return "super_admin";
  return roles[0] ?? null;
}

// Local demo replacements for server functions (no service role key needed locally)
export async function demoCreateStaffAccount(data: {
  email: string;
  password: string;
  fullName: string;
  role: AppRole;
  enterpriseId: string;
}) {
  const db = loadDb();
  const session = loadSession();
  const callerId = session?.user?.id;
  const callerRole = getCallerRole(db, callerId);
  const callerProfile = db.profiles.find((p) => p.id === callerId);

  if (callerRole !== "super_admin" && callerRole !== "admin") {
    throw new Error("Недостаточно прав");
  }
  if (!canAssignRole({ callerRole, targetRole: data.role as StaffRole })) {
    throw new Error("Только супер‑админ может назначать роль супер‑админа");
  }
  if (
    !canManageEnterprise({
      isSuperAdmin: callerRole === "super_admin",
      callerEnterpriseId: callerProfile?.enterprise_id ?? null,
      targetEnterpriseId: data.enterpriseId,
    })
  ) {
    throw new Error("Нельзя создать сотрудника в другом предприятии");
  }
  if (db.accounts.some((a) => a.email.toLowerCase() === data.email.trim().toLowerCase())) {
    throw new Error("Пользователь с таким email уже существует");
  }
  const id = makeUuid();
  db.accounts.push({
    id,
    email: data.email.trim(),
    password: data.password,
    full_name: data.fullName.trim(),
    role: data.role,
    enterprise_id: data.enterpriseId,
  });
  db.profiles.push({
    id,
    email: data.email.trim(),
    full_name: data.fullName.trim(),
    enterprise_id: data.enterpriseId,
    created_at: new Date().toISOString(),
  });
  db.user_roles.push({ id: makeUuid(), user_id: id, role: data.role });
  saveDb(db);
  return { id };
}

export async function demoDeleteStaffAccount(userId: string) {
  const db = loadDb();
  const session = loadSession();
  const callerId = session?.user?.id;
  if (callerId === userId) throw new Error("Нельзя удалить себя");

  const callerRole = getCallerRole(db, callerId);
  const callerProfile = db.profiles.find((p) => p.id === callerId);
  const targetRole = getCallerRole(db, userId);
  const targetProfile = db.profiles.find((p) => p.id === userId);

  if (callerRole !== "super_admin" && callerRole !== "admin") {
    throw new Error("Недостаточно прав");
  }
  if (callerRole !== "super_admin" && targetRole === "super_admin") {
    throw new Error("Супер‑админа удалить нельзя");
  }
  if (
    !canDeleteStaffMember({
      callerRole,
      callerUserId: callerId,
      callerEnterpriseId: callerProfile?.enterprise_id ?? null,
      targetRole,
      targetUserId: userId,
      targetEnterpriseId: targetProfile?.enterprise_id ?? null,
    })
  ) {
    throw new Error("Недостаточно прав для удаления этого сотрудника");
  }
  db.accounts = db.accounts.filter((a) => a.id !== userId);
  db.profiles = db.profiles.filter((p) => p.id !== userId);
  db.user_roles = db.user_roles.filter((r) => r.user_id !== userId);
  saveDb(db);
  return { ok: true };
}

export async function demoCreateEnterpriseWithOwner(data: {
  name: string;
  ownerName: string;
  ownerEmail: string;
  ownerPassword: string;
}) {
  const db = loadDb();
  if (db.accounts.some((a) => a.email.toLowerCase() === data.ownerEmail.trim().toLowerCase())) {
    throw new Error("Пользователь с таким email уже существует");
  }
  const session = loadSession();
  const entId = makeUuid();
  const ownerId = makeUuid();
  const now = new Date().toISOString();
  db.enterprises.push({
    id: entId,
    name: data.name.trim(),
    created_by: session?.user?.id ?? USER_SUPER,
    created_at: now,
    updated_at: now,
  });
  db.tariffs.push({
    id: makeUuid(),
    enterprise_id: entId,
    name: "Стандарт",
    price_per_m2: 1500,
    is_active: true,
    created_at: now,
    updated_at: now,
  });
  db.accounts.push({
    id: ownerId,
    email: data.ownerEmail.trim(),
    password: data.ownerPassword,
    full_name: data.ownerName.trim(),
    role: "admin",
    enterprise_id: entId,
  });
  db.profiles.push({
    id: ownerId,
    email: data.ownerEmail.trim(),
    full_name: data.ownerName.trim(),
    enterprise_id: entId,
    created_at: now,
  });
  db.user_roles.push({ id: makeUuid(), user_id: ownerId, role: "admin" });
  saveDb(db);
  return { id: entId, ownerId };
}

export function resetLocalDemoDb() {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(DB_STORAGE_KEY);
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  }
}
