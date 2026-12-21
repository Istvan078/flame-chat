import admin from 'firebase-admin';
import { readFileSync } from 'node:fs';
import {
  computeAllSuggestions,
  syncFriendLists,
} from '../utils/friend-suggestions.js';
import {
  createFriendshipId,
  isValidMemberUid,
  parseFriendshipId,
} from '../utils/friendships.js';
import { toSearchName } from '../utils/search-name.js';

const EMULATOR_VARS = ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST'];
const emulatorVarsSet = EMULATOR_VARS.filter(name => process.env[name]);
if (emulatorVarsSet.length && emulatorVarsSet.length !== EMULATOR_VARS.length)
  throw new Error(`Emulátorhoz mindkettő kell: ${EMULATOR_VARS.join(', ')}`);

if (emulatorVarsSet.length) {
  admin.initializeApp({
    projectId: process.env.GCLOUD_PROJECT ?? 'demo-flamechat',
  });
} else {
  const keyPath =
    process.env.GOOGLE_APPLICATION_CREDENTIALS ??
    new URL('../config/service-account.json', import.meta.url);
  const serviceAccount = JSON.parse(readFileSync(keyPath, 'utf8'));
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: serviceAccount.project_id,
  });
}

const db = admin.firestore();
const apply = process.argv.includes('--apply');
const BATCH_SIZE = 400;

const asArray = value => (Array.isArray(value) ? value : []);

function report(label, items, limit = 20) {
  console.log(`${label}: ${items.length}`);
  for (const item of items.slice(0, limit)) console.log(`   ${item}`);
  if (items.length > limit) console.log(`   ... és még ${items.length - limit}`);
}

async function listAllAuthUids() {
  const uids = [];
  let pageToken;
  do {
    const page = await admin.auth().listUsers(1000, pageToken);
    uids.push(...page.users.map(user => user.uid));
    pageToken = page.pageToken;
  } while (pageToken);
  return uids;
}

async function loadExpectedFriendLists() {
  const accepted = await db
    .collection('friendships')
    .where('status', '==', 'accepted')
    .get();
  const expected = new Map();
  const invalidIds = [];
  const add = (uid, friendUid) => {
    if (!expected.has(uid)) expected.set(uid, new Set());
    expected.get(uid).add(friendUid);
  };

  for (const doc of accepted.docs) {
    const members = parseFriendshipId(doc.id);
    if (!members) {
      invalidIds.push(doc.id);
      continue;
    }
    add(members[0], members[1]);
    add(members[1], members[0]);
  }

  return { expected, acceptedCount: accepted.size, invalidIds };
}

async function loadCurrentFriendLists() {
  const snapshot = await db.collection('friendLists').get();
  return new Map(
    snapshot.docs.map(doc => [doc.id, new Set(asArray(doc.get('friends')))]),
  );
}

function friendshipIdsToSync(expected, current) {
  const ids = new Set();
  const collectMissing = (from, against) => {
    for (const [uid, friends] of from) {
      for (const friendUid of friends) {
        if (!against.get(uid)?.has(friendUid))
          ids.add(createFriendshipId(uid, friendUid));
      }
    }
  };

  collectMissing(expected, current);
  collectMissing(current, expected);
  return [...ids].filter(id => parseFriendshipId(id));
}

async function loadSearchNameUpdates() {
  const profiles = await db
    .collection('profiles')
    .select('displayName', 'searchName')
    .get();

  return profiles.docs
    .map(doc => ({
      ref: doc.ref,
      current: doc.get('searchName') ?? '',
      next: toSearchName(doc.get('displayName')),
    }))
    .filter(({ current, next }) => current !== next);
}

async function writeSearchNames(updates) {
  for (let start = 0; start < updates.length; start += BATCH_SIZE) {
    const batch = db.batch();
    updates
      .slice(start, start + BATCH_SIZE)
      .forEach(({ ref, next }) => batch.update(ref, { searchName: next }));
    await batch.commit();
  }
}

const formatItems = items =>
  items.map(({ uid, mutualCount }) => `${uid}(${mutualCount})`).join(', ');

async function main() {
  console.log(apply ? '*** ÉLES FUTÁS (--apply) ***' : '*** PRÓBAFUTTATÁS ***');

  const authUids = await listAllAuthUids();
  const invalidAuthUids = authUids.filter(uid => !isValidMemberUid(uid));

  const { expected, acceptedCount, invalidIds } =
    await loadExpectedFriendLists();
  const current = await loadCurrentFriendLists();
  const idsToSync = friendshipIdsToSync(expected, current);
  const searchNameUpdates = await loadSearchNameUpdates();

  console.log(`\nAuth-fiókok: ${authUids.length}`);
  report('Mintán kívüli uid (a B rész chatId-szabálya miatt 0 kell)', invalidAuthUids);
  console.log(`\nElfogadott barátságok: ${acceptedCount}`);
  report('Hibás barátság-azonosító', invalidIds);
  console.log(`friendLists dokumentumok most: ${current.size}, várt: ${expected.size}`);
  report('Szinkronizálandó barátságok', idsToSync);
  console.log(`searchName ${apply ? 'frissítve' : 'frissítendő'}: ${searchNameUpdates.length}`);

  let synced = 0;
  let failed = 0;
  if (apply) {
    for (const id of idsToSync) {
      try {
        await syncFriendLists(id);
        synced++;
      } catch (error) {
        failed++;
        console.error(`   HIBA ${id}:`, error.message);
      }
    }
    await writeSearchNames(searchNameUpdates);
  }

  const suggestions = apply
    ? await computeAllSuggestions()
    : await computeAllSuggestions({ apply: false, friendLists: expected });

  console.log(`\nJavaslatok: ${suggestions.users} profil`);
  console.log(`   ${apply ? 'Megírva' : 'Írandó'}: ${suggestions.writes.length}, törölve${apply ? '' : ' lenne'}: ${suggestions.deletes.length}`);
  report(
    `Népszerű userek${suggestions.popularChanged ? ' (változott)' : ''}`,
    suggestions.popularUids,
    10,
  );
  report(
    'Minta a javaslatokból (uid: javasolt(közös ismerősök))',
    suggestions.writes.map(({ uid, items }) => `${uid}: ${formatItems(items)}`),
    10,
  );

  console.log('\n=== Összesítés ===');
  if (apply) console.log(`friendLists szinkronizálva: ${synced} / ${idsToSync.length}`);
  if (failed) console.log(`Sikertelen: ${failed}`);
  if (failed || invalidAuthUids.length || invalidIds.length) process.exitCode = 1;
}

try {
  await main();
} finally {
  await admin.app().delete();
}
