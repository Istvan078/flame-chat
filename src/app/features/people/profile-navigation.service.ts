import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { PeopleStateService } from './people-state.service';
import { PeopleService } from './people.service';

@Injectable({
  providedIn: 'root',
})
export class ProfileNavigationService {
  private readonly router = inject(Router);
  private readonly peopleService = inject(PeopleService);
  private readonly peopleState = inject(PeopleStateService);

  open(uid: string): Promise<boolean> {
    const profiles = this.peopleState.userProfiles();
    const legacyProfile = profiles.find(profile => profile.uid === uid);

    if (legacyProfile) {
      this.peopleService.userProfilesSubject.next(profiles);
      this.peopleService.friendProfileSubject.next(legacyProfile);
    }

    return this.router.navigate(['/', uid, 'friend-profile']);
  }
}
