import admin from 'firebase-admin';

export async function updatePresenceAccess(friendshipId) {
  const snapshot = await admin
    .firestore()
    .doc(`friendships/${friendshipId}`)
    .get();

  const allowed = snapshot.data()?.status === 'accepted';
  const { seconds, nanoseconds } = snapshot.readTime;
  const accessRef = admin.database().ref(`presenceAccess/${friendshipId}`);

  await accessRef.transaction(current => {
    if (current) {
      const isNewer =
        current.seconds > seconds ||
        (current.seconds === seconds && current.nanoseconds >= nanoseconds);

      if (isNewer) return;
    }

    return {
      allowed,
      seconds,
      nanoseconds,
    };
  });

  return allowed;
}
