#!/usr/bin/env node
// One-off Directus migration: add optional `cover_video` file field on `posts`.
// Idempotent. Dry-run by default; pass --apply to write.
//
//   DIRECTUS_TOKEN=... node scripts/cms-migrate-post-cover-video.mjs [--apply]
//
// Field to create:
//   collection: posts
//   field:      cover_video
//   type:       uuid
//   interface:  file (special: file) → relation to directus_files
//   nullable:   true
//   note:       Optional cover/hero video. Keep cover_image as poster + OG image.

const DIRECTUS_URL = process.env.DIRECTUS_URL ?? "https://cms.amartuvshin.com";
const DIRECTUS_TOKEN = process.env.DIRECTUS_TOKEN;
const APPLY = process.argv.includes("--apply");
const PUBLIC_POLICY = "abf8a154-5b1c-4a46-ac9c-7300570f4f17";

if (!DIRECTUS_TOKEN) {
  console.error("DIRECTUS_TOKEN is required");
  process.exit(1);
}

async function api(path, init) {
  const res = await fetch(`${DIRECTUS_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${DIRECTUS_TOKEN}`,
      ...init?.headers,
    },
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  if (!res.ok) {
    const message = json.errors?.[0]?.message ?? text;
    throw new Error(`${init?.method ?? "GET"} ${path} -> ${res.status}: ${message}`);
  }
  return json.data;
}

const get = (path) => api(path);
const post = (path, body) => api(path, { method: "POST", body: JSON.stringify(body) });
const patch = (path, body) => api(path, { method: "PATCH", body: JSON.stringify(body) });

const planned = [];
function plan(label, before, after, run) {
  planned.push({ label, before, after, run });
}

async function planSchema() {
  const fields = await get("/fields/posts");
  const existing = new Set(fields.map((f) => f.field));
  const sort = Math.max(...fields.map((f) => f.meta?.sort ?? 0), 0) + 1;

  if (!existing.has("cover_video")) {
    plan(
      "field posts.cover_video",
      "(missing)",
      "uuid file → directus_files (nullable)",
      () =>
        post("/fields/posts", {
          field: "cover_video",
          type: "uuid",
          meta: {
            interface: "file",
            special: ["file"],
            display: "file",
            width: "half",
            sort,
            note: "Optional cover/hero video. Keep cover_image as the poster and Open Graph image.",
            options: {
              folder: null,
            },
          },
          schema: { is_nullable: true },
        }),
    );
  }

  const perms = await get(
    `/permissions?filter[policy][_eq]=${PUBLIC_POLICY}&filter[action][_eq]=read` +
      `&filter[collection][_eq]=posts&fields=id,collection,fields`,
  );
  const postsPerm = perms[0];
  if (!postsPerm) {
    plan("public read permission posts", "(missing)", "fields include cover_video", () =>
      post("/permissions", {
        policy: PUBLIC_POLICY,
        collection: "posts",
        action: "read",
        fields: ["*"],
        permissions: {},
        validation: {},
      }),
    );
  } else if (
    Array.isArray(postsPerm.fields) &&
    !postsPerm.fields.includes("*") &&
    !postsPerm.fields.includes("cover_video")
  ) {
    const nextFields = [...postsPerm.fields, "cover_video"];
    plan(
      "public read permission posts",
      postsPerm.fields.join(","),
      nextFields.join(","),
      () => patch(`/permissions/${postsPerm.id}`, { fields: nextFields }),
    );
  }
}

async function main() {
  await planSchema();

  if (planned.length === 0) {
    console.log("Nothing to do — posts.cover_video already present and readable.");
    return;
  }

  console.log(APPLY ? "Applying:" : "Dry run (pass --apply to write):");
  for (const step of planned) {
    console.log(`- ${step.label}`);
    console.log(`    before: ${step.before}`);
    console.log(`    after:  ${step.after}`);
  }

  if (!APPLY) return;

  for (const step of planned) {
    await step.run();
    console.log(`✓ ${step.label}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
