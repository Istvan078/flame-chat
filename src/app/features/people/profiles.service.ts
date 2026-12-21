import {
  EnvironmentInjector,
  inject,
  Injectable,
  runInInjectionContext,
} from '@angular/core';
import { AngularFirestore } from '@angular/fire/compat/firestore';
import { map, Observable } from 'rxjs';
import {
  PRIVATE_PROFILE_FIELDS,
  PrivateProfile,
  ProfileFields,
  ProfileSummary,
  PUBLIC_PROFILE_FIELDS,
  PublicProfile,
} from './profile.model';
import { toSearchName } from './search-name';

@Injectable({
  providedIn: 'root',
})
export class ProfilesService {
  private readonly injector = inject(EnvironmentInjector);
  private readonly fireStore = inject(AngularFirestore);

  async saveProfile(uid: string, data: ProfileFields): Promise<void> {
    if (!uid) return;
    const publicData = pickFields(data, PUBLIC_PROFILE_FIELDS);
    if (data.displayName != null)
      publicData.searchName = toSearchName(data.displayName);
    const privateData = pickFields(data, PRIVATE_PROFILE_FIELDS);
    const hasPublic = Object.keys(publicData).length > 0;
    const hasPrivate = Object.keys(privateData).length > 0;
    if (!hasPublic && !hasPrivate) return;

    const batch = runInInjectionContext(this.injector, () =>
      this.fireStore.firestore.batch(),
    );
    if (hasPublic)
      batch.set(this.docRef(`profiles/${uid}`), publicData, { merge: true });
    if (hasPrivate)
      batch.set(this.docRef(`profiles/${uid}/private/info`), privateData, {
        merge: true,
      });
    try {
      await batch.commit();
    } catch (err) {
      console.warn('Firestore profil mentése sikertelen:', err);
    }
  }

  private docRef(path: string) {
    return runInInjectionContext(
      this.injector,
      () => this.fireStore.doc(path).ref,
    );
  }

  async getPublicProfile(uid: string): Promise<PublicProfile | null> {
    const snapshot = await this.docRef(`profiles/${uid}`).get({
      source: 'server',
    });
    if (!snapshot.exists) return null;
    return snapshot.data() as PublicProfile;
  }

  watchBlockedPeople(uid: string): Observable<string[]> {
    return runInInjectionContext(this.injector, () =>
      this.fireStore
        .doc<Partial<PrivateProfile>>(`profiles/${uid}/private/info`)
        .valueChanges(),
    ).pipe(
      map(info =>
        Array.isArray(info?.blockedPeople) ? info.blockedPeople : [],
      ),
    );
  }

  async searchProfiles(prefix: string, limit = 10): Promise<ProfileSummary[]> {
    const snapshot = await runInInjectionContext(this.injector, () =>
      this.fireStore.firestore
        .collection('profiles')
        .where('searchName', '>=', prefix)
        .where('searchName', '<=', `${prefix}\uf8ff`)
        .orderBy('searchName')
        .limit(limit)
        .get(),
    );

    return snapshot.docs.map(doc => {
      const data = doc.data() as Partial<PublicProfile>;
      return {
        uid: doc.id,
        displayName: data.displayName || '',
        profilePicture: data.profilePicture || '',
      };
    });
  }
}

function pickFields<K extends keyof ProfileFields>(
  data: ProfileFields,
  fields: readonly K[],
): Pick<ProfileFields, K> {
  const picked = {} as Pick<ProfileFields, K>;
  for (const field of fields) {
    if (data[field] != null) picked[field] = data[field];
  }
  return picked;
}
