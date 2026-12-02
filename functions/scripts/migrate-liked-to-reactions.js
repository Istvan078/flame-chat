import admin from 'firebase-admin';
import { readFileSync } from 'node:fs';
const keyPath =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ??
  new URL('../config/service-account.json', import.meta.url);

const serviceAccount = JSON.parse(readFileSync(keyPath, 'utf8'));
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: serviceAccount.project_id,
});
const db = admin.firestore();
const { FieldValue } = admin.firestore;
const apply = process.argv.includes('--apply');

const snap = await db.collection('users/posts/shared').get();
const writer = db.bulkWriter();
let count = 0;
let failed = 0;

for (const doc of snap.docs) {
  const { liked, reactions } = doc.data();
  if (!Array.isArray(liked)) continue;
  const merged = {
    ...Object.fromEntries(liked.map(uid => [uid, '👍'])),
    ...(reactions ?? {}),
  };
  count++;
  console.log(
    `${doc.id}: liked=${liked.length} -> reactions=${Object.keys(merged).length}`,
  );
  if (apply) {
    writer
      .update(
        doc.ref,
        { reactions: merged, liked: FieldValue.delete() },
        { lastUpdateTime: doc.updateTime },
      )
      .catch(err => {
        failed++;
        console.warn(
          `${doc.id}: SKIPPED (${err.code ?? err.message}) - futtasd újra`,
        );
      });
  }
}

await writer.close();
console.log(
  `${apply ? 'Migrated' : 'Would migrate'} ${count - failed} posts.` +
    (failed ? ` ${failed} skipped, run again.` : ''),
);
