import {
  EnvironmentInjector,
  inject,
  Injectable,
  runInInjectionContext,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AngularFirestore } from '@angular/fire/compat/firestore';
import firebase from 'firebase/compat/app';
import { firstValueFrom } from 'rxjs';
import { Environments } from 'src/app/environments';
import { FriendshipData, FriendSuggestionsData } from './friendship.model';

@Injectable({
  providedIn: 'root',
})
export class FriendshipService {
  private readonly firestore = inject(AngularFirestore);
  private readonly injector = inject(EnvironmentInjector);
  private readonly http = inject(HttpClient);

  private readonly collectionPath = 'friendships';

  private docRef(id: string) {
    return runInInjectionContext(
      this.injector,
      () => this.firestore.doc(`${this.collectionPath}/${id}`).ref,
    );
  }

  createFriendshipId(uidA: string, uidB: string) {
    if (
      uidA === uidB ||
      !/^[A-Za-z0-9]+$/.test(uidA) ||
      !/^[A-Za-z0-9]+$/.test(uidB)
    )
      throw new Error('Invalid friendship members.');

    return [uidA, uidB].sort().join('_');
  }

  sendRequest(uid: string, friendUid: string): Promise<void> {
    const id = this.createFriendshipId(uid, friendUid);

    return this.docRef(id).set({
      members: [uid, friendUid].sort(),
      requestedBy: uid,
      status: 'pending',
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  }

  acceptRequest(friendshipId: string): Promise<void> {
    return this.docRef(friendshipId).update({
      status: 'accepted',
      acceptedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
  }

  removeFriendShip(friendshipId: string): Promise<void> {
    return this.docRef(friendshipId).delete();
  }

  watchFriendships(uid: string) {
    return runInInjectionContext(this.injector, () =>
      this.firestore
        .collection<FriendshipData>(this.collectionPath, ref =>
          ref.where('members', 'array-contains', uid),
        )
        .valueChanges({ idField: 'id' }),
    );
  }

  watchSuggestions(uid: string) {
    return runInInjectionContext(this.injector, () =>
      this.firestore
        .doc<FriendSuggestionsData>(`friendSuggestions/${uid}`)
        .valueChanges(),
    );
  }

  blockUser(friendUid: string): Promise<unknown> {
    return firstValueFrom(
      this.http.post(`${Environments.API_URL}friends/block`, {
        uid: friendUid,
      }),
    );
  }
}
