import admin from 'firebase-admin';
import { onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import express from 'express';
import bodyParser from 'body-parser';
import fileParser from 'express-multipart-file-parser';
import webpush from 'web-push';
import cors from 'cors';
import {
  onDocumentCreated,
  onDocumentDeleted,
  onDocumentWritten,
} from 'firebase-functions/v2/firestore';
import { updatePresenceAccess } from './utils/presence-access.js';
import {
  computeAllSuggestions,
  initialSuggestionsFor,
  syncFriendLists,
} from './utils/friend-suggestions.js';
import { createFriendshipId, isValidMemberUid } from './utils/friendships.js';
admin.initializeApp();

const app = express();

app.use(bodyParser.json());
app.use(fileParser);
app.use(cors({ origin: true }));

const verifyToken = async (req, res, next) => {
  const header = req.headers.authorization ?? '';
  const idToken = header.startsWith('Bearer ') ? header.slice(7) : header;
  if (!idToken) return res.sendStatus(401);
  try {
    req.user = await admin.auth().verifyIdToken(idToken);
  } catch (error) {
    console.error('Hiba történt a token ellenőrzésekor:', error.code ?? error);
    return res.sendStatus(401);
  }
  next();
};

const isAdmin = user => user?.admin === true || user?.superAdmin === true;
const isSuperAdmin = user => user?.superAdmin === true;

const requireAdmin = (req, res, next) =>
  isAdmin(req.user) ? next() : res.sendStatus(403);
const requireSuperAdmin = (req, res, next) =>
  isSuperAdmin(req.user) ? next() : res.sendStatus(403);

const isValidUid = uid => typeof uid === 'string' && uid.length > 0;

const normalizeClaims = claims => ({
  basic: claims?.basic === true,
  admin: claims?.admin === true,
  superAdmin: claims?.superAdmin === true,
});

function canSetClaims(caller, targetUid, currentClaims, nextClaims) {
  if (isSuperAdmin(caller)) return true;
  const current = normalizeClaims(currentClaims);
  const rolesUnchanged =
    nextClaims.admin === current.admin &&
    nextClaims.superAdmin === current.superAdmin;
  if (isAdmin(caller)) return rolesUnchanged;
  return (
    targetUid === caller.uid &&
    !currentClaims &&
    !nextClaims.admin &&
    !nextClaims.superAdmin
  );
}

app.use(verifyToken);

app.post('/setCustomClaims', async (req, res) => {
  const { uid, claims } = req.body;
  if (!isValidUid(uid)) return res.sendStatus(400);
  try {
    const target = await admin.auth().getUser(uid);
    const nextClaims = normalizeClaims(claims);
    if (!canSetClaims(req.user, uid, target.customClaims, nextClaims))
      return res.sendStatus(403);
    await admin.auth().setCustomUserClaims(uid, nextClaims);
    console.log('Felhasználó claimsek sikeresen beállítva.');
    res.json({ message: 'OK' });
  } catch (error) {
    console.error('Hiba történt a felhasználó claimsek beállításakor:', error);
    res.sendStatus(error.code === 'auth/user-not-found' ? 404 : 500);
  }
});

app.post('/setUserProfile', requireSuperAdmin, async (req, res) => {
  const { uid, displayName, profilePicture, phoneNumber, email } = req.body;
  if (!isValidUid(uid)) return res.sendStatus(400);
  const updates = Object.fromEntries(
    Object.entries({
      displayName,
      photoURL: profilePicture,
      phoneNumber,
      email,
    }).filter(([, value]) => typeof value === 'string' && value !== ''),
  );
  try {
    await admin.auth().updateUser(uid, updates);
    res.json({ message: 'Sikeres profil módosítás!', uid });
  } catch (err) {
    console.error(err);
    res.sendStatus(500);
  }
});

app.post('/deleteUser', requireSuperAdmin, async (req, res) => {
  const { uid } = req.body;
  if (!isValidUid(uid)) return res.sendStatus(400);
  try {
    await admin.auth().deleteUser(uid);
    res.json({ message: 'Felhasználó sikeresen törölve!' });
  } catch (err) {
    console.error(err);
    res.sendStatus(500);
  }
});

app.get('/users', requireAdmin, (req, res) => {
  admin
    .auth()
    .listUsers()
    .then(userRecords => {
      const users = userRecords.users.map(user => ({
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        claims: user.customClaims,
        profilePicture: user.photoURL,
        phoneNumber: user.phoneNumber,
        // Egyéb felhasználói adatok ......
      }));
      res.json(users);
    })
    .catch(error => {
      console.error('Hiba történt a felhasználók lekérésekor:', error);
      res.sendStatus(500);
    });
});

app.get('/users/:uid/claims', (req, res) => {
  const { uid } = req.params;
  if (uid !== req.user.uid && !isAdmin(req.user)) return res.sendStatus(403);
  admin
    .auth()
    .getUser(uid)
    .then(userRecord => {
      res.json(userRecord.customClaims);
    })
    .catch(error => {
      console.error('Hiba történt a felhasználó lekérdezésekor:', error);
      res.sendStatus(500);
    });
});

app.post('/friends/block', async (req, res) => {
  const callerUid = req.user.uid;
  const targetUid = req.body?.uid;
  if (
    !isValidMemberUid(callerUid) ||
    !isValidMemberUid(targetUid) ||
    targetUid === callerUid
  )
    return res.sendStatus(400);

  const db = admin.firestore();
  const friendshipId = createFriendshipId(callerUid, targetUid);
  try {
    const batch = db.batch();
    batch.delete(db.doc(`friendships/${friendshipId}`));
    batch.set(
      db.doc(`profiles/${callerUid}/private/info`),
      { blockedPeople: admin.firestore.FieldValue.arrayUnion(targetUid) },
      { merge: true },
    );
    await batch.commit();
    await updatePresenceAccess(friendshipId);
    res.json({ blocked: targetUid });
  } catch (error) {
    console.error('Hiba történt a tiltáskor:', error);
    res.sendStatus(500);
  }
});

// const vapidKeys = {
//   publicKey: environments.VAPID_PUBLIC_KEY,
//   privateKey: environments.VAPID_PRIVATE_KEY,
// };

// inicializálás
// webpush.setVapidDetails(
//   'mailto:kalmaristvan078@gmail.com',
//   vapidKeys.publicKey,
//   vapidKeys.privateKey,
// );

app.route('/message').post((req, res) => {
  const msg = req.body.msg;
  const reaction = req.body.reaction;
  const subscriptions = req.body.sub;
  const openUrl = 'https://flamechat07.web.app/message/';
  const reactedFriendId = msg.reactedFriendId;

  const notificationPayload = {
    notification: {
      title: reaction ? msg.reactedDName : msg.displayName,
      body: reaction ? reaction + '( ' + msg.message + ' )' : msg.message,
      icon: reaction ? msg.reactedProfPhoto : msg.profilePhoto,
      vibrate: [100, 50, 100],
      data: {
        onActionClick: {
          default: {
            operation: 'openWindow',
            url: reaction ? openUrl + reactedFriendId : openUrl + msg.senderId,
          },
          navigate: {
            operation: 'openWindow',
            url: reaction ? openUrl + reactedFriendId : openUrl + msg.senderId,
          },
        },
      },
    },
  };

  const sendNotifications = subscriptions.map(sub => {
    return webpush.sendNotification(sub, JSON.stringify(notificationPayload));
  });

  Promise.all(sendNotifications)
    .then(response =>
      res.status(200).json({ message: 'Értesítés sikeresen elküldve!' }),
    )
    .catch(err => {
      console.error('Hiba az értesítés kiküldésekor', err);
      res.sendStatus(500);
    });
});

app.route('/post').post((req, res) => {
  const postedBy = req.body.user;
  const subscriptionss = req.body.subscriptions;
  const notificationPayloadd = {
    notification: {
      title: postedBy.displayName,
      icon: postedBy.profilePicture,
      body: 'Új bejegyzést osztott meg veled',
      vibrate: [100, 50, 100],
      data: {
        onActionClick: {
          default: {
            operation: 'navigateLastFocusedOrOpen',
            url: 'https://flamechat07.web.app/my-posts',
          },
          navigate: {
            operation: 'navigateLastFocusedOrOpen',
            url: 'https://flamechat07.web.app/my-posts',
          },
        },
      },
      actions: [
        {
          action: 'navigate',
          title: 'Megnézem',
        },
      ],
    },
  };

  const sendNotificationss = subscriptionss.map(sub => {
    return webpush.sendNotification(sub, JSON.stringify(notificationPayloadd));
  });

  Promise.all(sendNotificationss)
    .then(response => res.status(200).json({ message: response }))
    .catch(err => {
      console.error('Hiba az értesítés kiküldésekor', err);
      res.sendStatus(500);
    });
});

export const api = onRequest({ cors: true }, app);

export const resetAiLimit = onSchedule(
  {
    schedule: '0 0 * * *', // cron syntax, minden nap 00:00
    timeZone: 'Europe/Budapest',
  },
  async () => {
    try {
      const aiLimitId = (
        await admin.firestore().collection('ai/messaging/usage').get()
      ).docs[0].id;
      await admin
        .firestore()
        .collection('ai/messaging/usage')
        .doc(aiLimitId)
        .update({
          limit: 0,
          resetAt: admin.firestore.FieldValue.serverTimestamp(),
        });
    } catch (err) {
      console.error('resetAiLimit error', err);
    }
  },
);

export const cleanupDeletedPost = onDocumentDeleted(
  {
    document: 'users/posts/shared/{postId}',
    minInstances: 0,
    maxInstances: 1,
    timeoutSeconds: 120,
    memory: '256MiB',
    retry: true,
  },
  async event => {
    const snapshot = event.data;
    if (!snapshot) return;

    const commentRef = snapshot.ref.collection('comments');
    await admin.firestore().recursiveDelete(commentRef);

    console.log(`Comments and reactions deleted: ${event.params.postId}`);
  },
);

const acceptedStatusChanged = event =>
  (event.data?.before?.get('status') === 'accepted') !==
  (event.data?.after?.get('status') === 'accepted');

export const syncPresenceAccess = onDocumentWritten(
  {
    document: 'friendships/{friendshipId}',
    maxInstances: 2,
    retry: true,
  },
  async event => {
    if (!acceptedStatusChanged(event)) return;
    await updatePresenceAccess(event.params.friendshipId);
  },
);

export const syncFriendGraph = onDocumentWritten(
  {
    document: 'friendships/{friendshipId}',
    maxInstances: 2,
    retry: true,
  },
  async event => {
    if (!acceptedStatusChanged(event)) return;
    await syncFriendLists(event.params.friendshipId);
  },
);

export const refreshFriendSuggestions = onSchedule(
  {
    schedule: '0 3 * * *',
    timeZone: 'Europe/Budapest',
    timeoutSeconds: 300,
  },
  async () => {
    const result = await computeAllSuggestions();
    console.log(
      `Javaslatok frissítve: ${result.users} user, ${result.writes.length} írás, ${result.deletes.length} törlés`,
    );
  },
);

export const initFriendSuggestions = onDocumentCreated(
  {
    document: 'profiles/{uid}',
    maxInstances: 2,
    retry: true,
  },
  async event => {
    await initialSuggestionsFor(event.params.uid);
  },
);
