export const UID_PATTERN = /^[A-Za-z0-9]+$/;

export const isValidMemberUid = uid =>
  typeof uid === 'string' && UID_PATTERN.test(uid);

export function createFriendshipId(uid, otherUid) {
  return [uid, otherUid].sort().join('_');
}

export function parseFriendshipId(friendshipId) {
  const members = String(friendshipId).split('_');
  const valid =
    members.length === 2 &&
    members.every(isValidMemberUid) &&
    members[0] < members[1];

  return valid ? members : null;
}
