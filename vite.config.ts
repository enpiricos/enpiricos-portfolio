import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const supabaseUrl =
    env.VITE_SUPABASE_URL ||
    env.NEXT_PUBLIC_SUPABASE_URL ||
    env.SUPABASE_URL ||
    "";
  const supabaseAnonKey =
    env.VITE_SUPABASE_ANON_KEY ||
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    env.SUPABASE_ANON_KEY ||
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    "";
  let commit = process.env.VERCEL_GIT_COMMIT_SHA || "";
  if (!commit) {
    const candidates = [
      "git",
      ...(process.platform === "win32" && process.env.ProgramFiles
        ? [join(process.env.ProgramFiles, "Git", "cmd", "git.exe")]
        : []),
    ];
    for (const executable of candidates) {
      try {
        commit = execFileSync(executable, ["rev-parse", "HEAD"], {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        }).trim();
        break;
      } catch {
        /* Source archives may not contain Git metadata. */
      }
    }
  }
  const { version } = JSON.parse(
    readFileSync(new URL("./package.json", import.meta.url), "utf8"),
  );
  const builtAt = new Date().toISOString();
  const configuredBuildNumber = process.env.APP_BUILD_NUMBER;
  // Numeric identity created by this build; a CI counter can override it.
  const buildNumber = configuredBuildNumber && /^\d+$/.test(configuredBuildNumber)
    ? configuredBuildNumber
    : String(Math.floor(Date.parse(builtAt) / 1000));
  const shortCommit = commit.slice(0, 7) || "local";
  const buildVersion = `${buildNumber} · ${shortCommit}`;

  return {
    plugins: [
      react(),
      {
        name: "build-identity",
        generateBundle() {
          this.emitFile({
            type: "asset",
            fileName: "build-info.json",
            source: JSON.stringify({
              version,
              commit: commit || null,
              builtAt,
              buildNumber,
              shortCommit,
              buildVersion,
            }),
          });
        },
      },
    ],
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(supabaseUrl),
      "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(supabaseAnonKey),
      __APP_BUILD_NUMBER__: JSON.stringify(buildNumber),
      __APP_COMMIT_SHORT__: JSON.stringify(shortCommit),
    },
  };
});
