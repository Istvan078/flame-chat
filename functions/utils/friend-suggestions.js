import admin from 'firebase-admin';
import { isValidMemberUid, parseFriendshipId } from './friendships.js';

export const MAX_SUGGESTIONS = 15;
export const POPULAR_USERS_COUNT = 30;
const BATCH_SIZE = 400;
const ALREADY_EXISTS = 6;

const asArray = value => (Array.isArray(value) ? value : []);

const byCountThenUid = ([uidA, countA], [uidB, countB]) =>
  countB - countA || (uidA < uidB ? -1 : uidA > uidB ? 1 : 0);

const sameItems = (current, next) =>
  current.length === next.length &&
  current.every(
    (item, index) =>
      item?.uid === next[index].uid &&
      item?.mutualCount === next[index].mutualCount,
  );

const sameUids = (current, next) =>
  current.length === next.length &&
  current.every((uid, index) => uid === next[index]);

export async function syncFriendLists(friendshipId) {
  const members = parseFriendshipId(friendshipId);
  if (!members) return null;

  const db = admin.firestore();
  const { FieldValue } = admin.firestore;
  const friendshipRef = db.doc(`friendships/${friendshipId}`);
  const listRefs = members.map(uid => db.doc(`friendLists/${uid}`));

  return db.runTransaction(async transaction => {
    const [friendship, ...lists] = await transaction.getAll(
      friendshipRef,
      ...listRefs,
    );
    const accepted = friendship.get('status') === 'accepted';

    lists.forEach((list, index) => {
      const otherUid = members[1 - index];
      const hasFriend = asArray(list.get('friends')).includes(otherUid);
      if (hasFriend === accepted) return;

      transaction.set(
        listRefs[index],
        {
          friends: accepted
            ? FieldValue.arrayUnion(otherUid)
            : FieldValue.arrayRemove(otherUid),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
    });

    return accepted;
  });
}

function readBlockedPeople(privateSnapshot) {
  const blockedBy = new Map();

  for (const doc of privateSnapshot.docs) {
    const owner = doc.ref.parent.parent;
    if (doc.id !== 'info' || owner?.parent.id !== 'profiles') continue;
    blockedBy.set(owner.id, new Set(asArray(doc.get('blockedPeople'))));
  }

  return blockedBy;
}

async function commitInBatches(db, operations) {
  for (let start = 0; start < operations.length; start += BATCH_SIZE) {
    const batch = db.batch();
    operations
      .slice(start, start + BATCH_SIZE)
      .forEach(operation => operation(batch));
    await batch.commit();
  }
}

export async function computeAllSuggestions({
  apply = true,
  friendLists,
} = {}) {
  const db = admin.firestore();
  const { FieldValue } = admin.firestore;

  const [profiles, lists, privateInfos, suggestions, popular] =
    await Promise.all([
      db.collection('profiles').select().get(),
      friendLists ? null : db.collection('friendLists').get(),
      db.collectionGroup('private').select('blockedPeople').get(),
      db.collection('friendSuggestions').get(),
      db.doc('meta/popularUsers').get(),
    ]);

  const profileUids = new Set(profiles.docs.map(doc => doc.id));
  const friendsOf =
    friendLists ??
    new Map(
      lists.docs.map(doc => [doc.id, new Set(asArray(doc.get('friends')))]),
    );
  const blockedBy = readBlockedPeople(privateInfos);
  const blockedBetween = (uid, otherUid) =>
    blockedBy.get(uid)?.has(otherUid) || blockedBy.get(otherUid)?.has(uid);

  const popularUids = [...friendsOf]
    .filter(([uid, friends]) => profileUids.has(uid) && friends.size > 0)
    .map(([uid, friends]) => [uid, friends.size])
    .sort(byCountThenUid)
    .slice(0, POPULAR_USERS_COUNT)
    .map(([uid]) => uid);

  const suggestionsFor = uid => {
    const friends = friendsOf.get(uid) ?? new Set();
    const isCandidate = candidate =>
      candidate !== uid &&
      !friends.has(candidate) &&
      profileUids.has(candidate) &&
      !blockedBetween(uid, candidate);

    const mutualCounts = new Map();
    for (const friend of friends) {
      for (const candidate of friendsOf.get(friend) ?? []) {
        if (isCandidate(candidate))
          mutualCounts.set(candidate, (mutualCounts.get(candidate) ?? 0) + 1);
      }
    }

    const items = [...mutualCounts]
      .sort(byCountThenUid)
      .slice(0, MAX_SUGGESTIONS)
      .map(([candidate, mutualCount]) => ({ uid: candidate, mutualCount }));

    for (const candidate of popularUids) {
      if (items.length >= MAX_SUGGESTIONS) break;
      if (isCandidate(candidate) && !mutualCounts.has(candidate))
        items.push({ uid: candidate, mutualCount: 0 });
    }

    return items;
  };

  ///////
  const existing = new Map(
    suggestions.docs.map(doc => [doc.id, asArray(doc.get('items'))]),
  );
  const writes = [];
  for (const uid of profileUids) {
    const items = suggestionsFor(uid);
    const current = existing.get(uid);
    const changed = current ? !sameItems(current, items) : items.length > 0;
    if (changed) writes.push({ uid, items });
  }
  const deletes = [...existing.keys()].filter(uid => !profileUids.has(uid));
  const popularChanged = !sameUids(asArray(popular.get('uids')), popularUids);

  if (apply) {
    const operations = [
      ...writes.map(
        ({ uid, items }) =>
          batch =>
            batch.set(db.doc(`friendSuggestions/${uid}`), {
              items,
              updatedAt: FieldValue.serverTimestamp(),
            }),
      ),
      ...deletes.map(
        uid => batch => batch.delete(db.doc(`friendSuggestions/${uid}`)),
      ),
    ];
    if (popularChanged)
      operations.push(batch =>
        batch.set(db.doc('meta/popularUsers'), {
          uids: popularUids,
          updatedAt: FieldValue.serverTimestamp(),
        }),
      );

    await commitInBatches(db, operations);
  }

  return {
    users: profileUids.size,
    writes,
    deletes,
    popularUids,
    popularChanged,
  };
}

export async function initialSuggestionsFor(uid) {
  if (!isValidMemberUid(uid)) return null;

  const db = admin.firestore();
  const { FieldValue } = admin.firestore;
  const [popular, privateInfo] = await db.getAll(
    db.doc('meta/popularUsers'),
    db.doc(`profiles/${uid}/private/info`),
  );

  const blocked = new Set(asArray(privateInfo.get('blockedPeople')));
  const items = asArray(popular.get('uids'))
    .filter(candidate => candidate !== uid && !blocked.has(candidate))
    .slice(0, MAX_SUGGESTIONS)
    .map(candidate => ({ uid: candidate, mutualCount: 0 }));
  if (!items.length) return items;

  try {
    await db.doc(`friendSuggestions/${uid}`).create({
      items,
      updatedAt: FieldValue.serverTimestamp(),
    });
  } catch (error) {
    if (error.code !== ALREADY_EXISTS) throw error;
  }

  return items;
}
