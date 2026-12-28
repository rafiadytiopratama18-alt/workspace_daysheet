import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootWorkspace = path.resolve(__dirname, "../..");
const repoRoot = path.resolve(rootWorkspace, "repos/FieldForceHub");
const outDir = path.resolve(rootWorkspace, "public/apps/fieldforce-hub");
const localSupabasePath = path.resolve(rootWorkspace, "adapters/local-supabase-engine.ts");
const bootstrapPath = path.resolve(rootWorkspace, "adapters/fieldforce/bootstrap.ts");

// Anonymize all real staff names from FieldForceHub source into fictional demo names at build time
const NAME_REPLACEMENTS = [
  ["Siti Firdaus", "Rina Kartika"],
  ["Muhamad Faizal Kako Djata", "Raka Pratama Putra"],
  ["Muhamad Faizal", "Raka Pratama"],
  ["Sindy Ayu Rahmawati", "Nadia Puspita Sari"],
  ["Mochamad Hanif Aziz", "Dewa Nugroho"],
  ["Mochamad Hanif", "Dewa Nugroho"],
  ["Bayu Maki", "Bayu Mahendra"],
  ["Anak Agung Sagung Dinda Andarini", "Ni Luh Ayu Pratiwi"],
  ["Anak Agung Sagung Dinda Andarin", "Ni Luh Ayu Pratiwi"],
  ["Made Rosa Wulandari", "Kadek Sari Lestari"],
  ["Dani Arisandi", "Putu Arya Mahendra"],
  ["Ni Made Rai Wahyuni", "Ni Komang Dewi Utami"],
  ["Elok Faixkotul Fazriah", "Citra Maharani"],
  ["Icha Indriyani Hidayati", "Larasati Putri"],
  ["Agung Wicaksono", "Bima Saputra"],
  ["Ogi Rizal Arianto", "Yoga Pratama"],
  ["Mukhamad Rokhan", "Fajar Santoso"],
  ["Riski Tri Wijaya", "Rendi Kurniawan"],
  ["Mariyati", "Sari Wulandari"],
  ["Slamet Riyadi", "Agus Hartono"],
  ["Beni Suciyanto", "Hendra Wijaya"],
  ["Ego Satya Permana", "Satria Wibowo"],
  ["M. Rizal Yunianto", "Rizal Mahendra"],
  ["M.Rizal Yunianto", "Rizal Mahendra"],
  ["Riski Lailatul Nikmah", "Aulia Rahmawati"],
  ["Ima Retno Purwaningsih", "Ratna Dewi"],
  ["Sonny Tisna Irawan", "Taufik Hidayat"],
  ["Enggriawan Dimas Prakoso", "Dimas Anggara"],
  ["Dedy Permana", "Rudi Setiawan"],
  ["Mochamad Syarof", "Ilham Ramadhan"],
  ["Dedy Dwi Susanto", "Wahyu Nugroho"],
  ["Indah Sriwahyu", "Intan Permata"],
  ["Komala Junia Darmayanti", "Luh Putu Melati"],
  ["Ni Made Nuraeni", "Ni Ketut Anggraini"],
  ["Nurul Eka Safitri", "Eka Febrianti"],
  ["Hubaidil Ahror", "Hafiz Maulana"],
  ["Rahmansyah", "Farhan Hakim"],
  ["Suci Puji Astutik", "Suci Rahmadani"],
  ["Tatuk Puji Asmara", "Bagas Kurnia"],
  ["Iko Nur Wardana", "Reza Wardana"],
  ["Andri Ermawan", "Andi Hermawan"],
  ["Achmad Rional Al Kubri", "Rian Saputra"],
  ["M. Irfan Rohmattulla", "Irfan Pratama"],
  ["Ni Made Apri Anggreni", "Ni Wayan Kartika"],
  ["Ni Putu Yuni Sartika S.Pd", "Ni Putu Yuni Lestari"],
  ["Made Novi Wardani", "Made Novi Sari"],
  ["083854377989", "081200001000"],
];

function anonymizeFieldForceNames(code) {
  let out = code;
  for (const [orig, repl] of NAME_REPLACEMENTS) {
    const upperOrig = orig.toUpperCase();
    const upperRepl = repl.toUpperCase();
    if (out.includes(orig)) out = out.split(orig).join(repl);
    if (out.includes(upperOrig)) out = out.split(upperOrig).join(upperRepl);
  }
  // Catch any remaining case-insensitive 'firda' occurrence
  if (/firda/i.test(out)) {
    out = out.replace(/firdaus/gi, (m) => (m === m.toUpperCase() ? "KARTIKA" : "Kartika"));
    out = out.replace(/firda/gi, (m) => (m === m.toUpperCase() ? "RINA" : "Rina"));
  }
  return out;
}

const FIELDFORCE_DEMO_ACCOUNTS = `export const hierarchyAccounts = [
  {
    username: "ff.admin",
    aliases: [],
    altCode: "master.all",
    pass: "ffdemo26",
    role: "ALL" as OperationalRole,
    level: "master" as AccountLevel,
    name: "Administrator",
    area: "Nasional",
    position: "Administrator",
  },
  {
    username: "ff.koordinator",
    aliases: [],
    altCode: "field.coordinator",
    pass: "ffdemo26",
    role: "FC" as OperationalRole,
    level: "user" as AccountLevel,
    name: "Rina Kartika",
    area: "East Java Bali Nusra",
    position: "Field Coordinator",
  },
  {
    username: "ff.merchandiser",
    aliases: [],
    altCode: "GSKMD320",
    pass: "ffdemo26",
    role: "MD" as OperationalRole,
    level: "user" as AccountLevel,
    name: "Raka Pratama Putra",
    area: "Denpasar",
    position: "Merchandiser",
  },
  {
    username: "ff.spesialis",
    aliases: [],
    altCode: "GSKMD342",
    pass: "ffdemo26",
    role: "MDPS" as OperationalRole,
    level: "user" as AccountLevel,
    name: "Nadia Puspita Sari",
    area: "Surabaya",
    position: "MD Product Specialist",
  },
  {
    username: "ff.sales",
    aliases: [],
    altCode: "34Q4001",
    pass: "ffdemo26",
    role: "Salesman" as OperationalRole,
    level: "user" as AccountLevel,
    name: "Dewa Nugroho",
    area: "Surabaya",
    position: "Sales Representative",
  },
  {
    username: "ff.teritori",
    aliases: [],
    altCode: "TS1",
    pass: "ffdemo26",
    role: "TS" as OperationalRole,
    level: "user" as AccountLevel,
    name: "Arif Budiman",
    area: "Surabaya",
    position: "Territory Sales",
  },
  {
    username: "ff.manager",
    aliases: [],
    altCode: "KAM1",
    pass: "ffdemo26",
    role: "KAM" as OperationalRole,
    level: "user" as AccountLevel,
    name: "Bayu Mahendra",
    area: "Nasional",
    position: "Key Account Manager",
  },
];`;

function pureLocalFieldForcePlugin() {
  return {
    name: "daysheet-fieldforce-pure-local",
    enforce: "pre",
    transform(code, id) {
      const normalized = id.replace(/\\/g, "/");
      if (!normalized.includes("/FieldForceHub/src/")) return null;

      let next = anonymizeFieldForceNames(code);
      if (normalized.endsWith("/FieldForceHub/src/main.tsx")) {
        next = `import ${JSON.stringify(bootstrapPath)};\n` + next;
        next = next.replace(/\bBrowserRouter\b/g, "HashRouter");
      }
      if (normalized.endsWith("/FieldForceHub/src/lib/authService.ts")) {
        next = next.replace(
          /export const hierarchyAccounts = \[[\s\S]*?\];/,
          () => FIELDFORCE_DEMO_ACCOUNTS,
        );
      }
      if (normalized.endsWith("/FieldForceHub/src/components/LoginPage.tsx")) {
        next = next
          .replace(/useState\("administrator"\)/g, 'useState("ff.admin")')
          .replace(/useState\("123"\)/g, 'useState("ffdemo26")')
          .replace(
            /Contoh: administrator, fc, md, salesman/g,
            "Contoh: ff.admin, ff.koordinator, ff.merchandiser",
          );
      }
      if (next !== code) {
        return { code: next, map: null };
      }
      return null;
    },
  };
}

export default async function () {
  const repoRequire = createRequire(path.join(repoRoot, "package.json"));
  const reactPluginPath = repoRequire.resolve("@vitejs/plugin-react");
  const reactMod = await import(pathToFileURL(reactPluginPath).href);
  const react = reactMod.default || reactMod;

  return {
    root: repoRoot,
    base: "./",
    plugins: [pureLocalFieldForcePlugin(), react()],
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://local.daysheet.invalid/fieldforce-hub"),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify("daysheet-pure-local-anon-key"),
    },
    resolve: {
      alias: {
        "@supabase/supabase-js": localSupabasePath,
      },
    },
    build: {
      outDir,
      emptyOutDir: true,
      sourcemap: false,
    },
  };
}
