// RTDB /users -> Firestore profiles/{uid} + profiles/{uid}/private/info
// Próbafuttatás: node scripts/migrate-profiles-to-firestore.js
// Éles írás:     node scripts/migrate-profiles-to-firestore.js --apply
// Többször is futtatható: merge-dzsel ír, a meglévő adatot csak frissíti.
import admin from 'firebase-admin';
import { readFileSync } from 'node:fs';

const keyPath =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ??
  new URL('../config/service-account.json', import.meta.url);

const serviceAccount = JSON.parse(readFileSync(keyPath, 'utf8'));
const databaseURL =
  process.env.FIREBASE_DATABASE_URL ??
  'https://flamechat07-default-rtdb.europe-west1.firebasedatabase.app';
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: serviceAccount.project_id,
  databaseURL,
});
const rtdb = admin.database();
const db = admin.firestore();
const apply = process.argv.includes('--apply');

// Ugyanazok a mezők, mint a profile.model.ts-ben és a firestore.rules-ban.
// Más mező nem kerülhet a dokumentumba, különben a szabályok
// a felhasználó későbbi mentéseit elutasítanák.
const PUBLIC_FIELDS = {
  displayName: 'string',
  profilePicture: 'string',
  gender: 'string',
  visibility: 'boolean',
};
const PRIVATE_FIELDS = {
  surname: 'string',
  firstname: 'string',
  email: 'string',
  phoneNumber: 'string',
  birthDate: 'string',
  blockedPeople: 'array',
};

// Csak a megadott mezőket veszi át, és csak akkor, ha a típusuk helyes.
function pickFields(user, fields) {
  const picked = {};
  for (const [field, type] of Object.entries(fields)) {
    let value = user[field];
    // Az RTDB a tömböket néha objektumként adja vissza ({0: 'a', 1: 'b'}).
    if (type === 'array' && value && typeof value === 'object')
      value = Object.values(value);
    const isValid =
      type === 'array' ? Array.isArray(value) : typeof value === type;
    if (isValid) picked[field] = value;
  }
  return picked;
}

// Duplikált profilnál azt választjuk, amelyik ki van töltve
// (van születési dátuma), azon belül azt, amelyikben több mező van.
function mostComplete(users) {
  return [...users].sort(
    (a, b) =>
      Number(Boolean(b.birthDate)) - Number(Boolean(a.birthDate)) ||
      Object.keys(b).length - Object.keys(a).length,
  )[0];
}

const snap = await rtdb.ref('users').once('value');
const allUsers = snap.val() ?? {};
const usersByUid = new Map();
let withoutUid = 0;

for (const [key, user] of Object.entries(allUsers)) {
  if (!user?.uid) {
    withoutUid++;
    console.warn(`${key}: nincs uid, kihagyva`);
    continue;
  }
  if (!usersByUid.has(user.uid)) usersByUid.set(user.uid, []);
  usersByUid.get(user.uid).push({ ...user, key });
}

const writer = db.bulkWriter();
let duplicates = 0;
let failed = 0;

for (const [uid, users] of usersByUid) {
  if (users.length > 1) {
    duplicates++;
    const keys = users.map(u => u.key).join(', ');
    console.warn(`${uid}: ${users.length} duplikált profil (${keys})`);
  }
  const user = mostComplete(users);
  const publicData = pickFields(user, PUBLIC_FIELDS);
  const privateData = pickFields(user, PRIVATE_FIELDS);
  const skipped = Object.keys({ ...PUBLIC_FIELDS, ...PRIVATE_FIELDS }).filter(
    field =>
      user[field] != null && !(field in publicData) && !(field in privateData),
  );
  console.log(
    `${uid}: public=[${Object.keys(publicData)}] private=[${Object.keys(privateData)}]` +
      (skipped.length ? ` ROSSZ TÍPUS, KIHAGYVA=[${skipped}]` : ''),
  );

  if (!apply) continue;
  const onError = err => {
    failed++;
    console.warn(`${uid}: HIBA (${err.code ?? err.message}) - futtasd újra`);
  };
  writer
    .set(db.doc(`profiles/${uid}`), publicData, { merge: true })
    .catch(onError);
  writer
    .set(db.doc(`profiles/${uid}/private/info`), privateData, { merge: true })
    .catch(onError);
}

await writer.close();
console.log(
  `${apply ? 'Átmásolva' : 'Átmásolná'}: ${usersByUid.size} profil. ` +
    `Duplikált: ${duplicates}. Uid nélkül kihagyva: ${withoutUid}.` +
    (failed ? ` Sikertelen írás: ${failed}, futtasd újra.` : ''),
);

const uidOf = key => allUsers[key]?.uid;

function auditFriendEntries() {
  const issues = {
    nonStringUid: [],
    unknownFriendKey: [],
    friendKeyMismatch: [],
    friendIdMismatch: [],
    oneSided: [],
  };
  for (const [userKey, user] of Object.entries(allUsers)) {
    if (user?.uid != null && typeof user.uid !== 'string')
      issues.nonStringUid.push(userKey);
    for (const [friendKey, entry] of Object.entries(user?.friends ?? {})) {
      const path = `users/${userKey}/friends/${friendKey}`;
      if (!uidOf(friendKey)) {
        issues.unknownFriendKey.push(path);
        continue;
      }
      if (entry?.friendKey != null && entry.friendKey !== friendKey)
        issues.friendKeyMismatch.push(path);
      if (entry?.friendId != null && entry.friendId !== uidOf(friendKey))
        issues.friendIdMismatch.push(path);
      if (!allUsers[friendKey]?.friends?.[userKey]) issues.oneSided.push(path);
    }
  }
  return issues;
}

async function shallowKeys(path) {
  const { access_token } = await admin.app().options.credential.getAccessToken();
  const res = await fetch(`${databaseURL}/${path}.json?shallow=true`, {
    headers: { Authorization: `Bearer ${access_token}` },
  });
  if (!res.ok) throw new Error(`${path || '/'}: HTTP ${res.status}`);
  return Object.keys((await res.json()) ?? {});
}

async function auditChats() {
  const owners = await shallowKeys('chats');
  const pairs = (
    await Promise.all(
      owners.map(async a => (await shallowKeys(`chats/${a}`)).map(b => [a, b])),
    )
  ).flat();
  const noAccess = pairs.filter(([a, b]) => !uidOf(a) && !uidOf(b));
  const oneSideMissing = pairs.filter(
    ([a, b]) => Boolean(uidOf(a)) !== Boolean(uidOf(b)),
  );
  return { total: pairs.length, noAccess, oneSideMissing };
}

async function findUidsMissingFromAuth() {
  const uids = [...usersByUid.keys()];
  const missing = [];
  for (let i = 0; i < uids.length; i += 100) {
    const batch = uids.slice(i, i + 100).map(uid => ({ uid }));
    const { notFound } = await admin.auth().getUsers(batch);
    missing.push(...notFound.map(id => id.uid));
  }
  return missing;
}

function report(label, items, limit = 20) {
  console.log(`${label}: ${items.length}`);
  for (const item of items.slice(0, limit))
    console.log(`   ${Array.isArray(item) ? item.join(' / ') : item}`);
  if (items.length > limit) console.log(`   ... és még ${items.length - limit}`);
}

console.log('\n--- RTDB-szabályok ellenőrzése (csak olvasás) ---');
console.log(`Gyökérkulcsok: ${(await shallowKeys('')).join(', ')}`);
const friendIssues = auditFriendEntries();
report('Nem szöveg típusú uid', friendIssues.nonStringUid);
report('Barátbejegyzés nem létező vagy uid nélküli profil kulcsával', friendIssues.unknownFriendKey);
report('friendKey mező eltér a bejegyzés kulcsától', friendIssues.friendKeyMismatch);
report('friendId mező eltér a barát uid-jától', friendIssues.friendIdMismatch);
report('Egyoldalú barátbejegyzés (a másiknál nincs párja)', friendIssues.oneSided);
const chats = await auditChats();
console.log(`Chat-párok összesen: ${chats.total}`);
report('Chat, amelyet senki sem érhet el (egyik kulcs sem élő profil)', chats.noAccess);
report('Chat, ahol csak az egyik fél profilja létezik', chats.oneSideMissing);
report('Profil uid-ja, amelyhez nincs Auth-fiók', await findUidsMissingFromAuth());
// Az RTDB-kapcsolat nyitva tartaná a programot, ezért lezárjuk.
await admin.app().delete();
