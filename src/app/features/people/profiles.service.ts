import {
  EnvironmentInjector,
  inject,
  Injectable,
  runInInjectionContext,
} from '@angular/core';
import { AngularFirestore } from '@angular/fire/compat/firestore';
import {
  PRIVATE_PROFILE_FIELDS,
  ProfileFields,
  PUBLIC_PROFILE_FIELDS,
  PublicProfile,
} from './profile.model';

@Injectable({
  providedIn: 'root',
})
export class ProfilesService {
  private readonly injector = inject(EnvironmentInjector);
  private readonly fireStore = inject(AngularFirestore);

  async saveProfile(uid: string, data: ProfileFields): Promise<void> {
    if (!uid) return;
    const publicData = pickFields(data, PUBLIC_PROFILE_FIELDS);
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
