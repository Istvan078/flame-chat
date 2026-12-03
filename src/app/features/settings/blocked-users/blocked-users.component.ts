import { Component, inject, OnInit } from '@angular/core';
import { PageIntroComponent } from 'src/app/shared/components/page-intro/page-intro.component';
import { IonicModule } from 'src/app/shared/ionic.module';
import { PeopleStateService } from '../../people/people-state.service';
import { PeopleService } from '../../people/people.service';
import { ToastService } from 'src/app/shared/services/toast.service';
import { UserClass } from '../../people/user.model';
import { ProfilesService } from '../../people/profiles.service';

@Component({
  selector: 'app-blocked-users',
  imports: [IonicModule, PageIntroComponent],
  templateUrl: './blocked-users.component.html',
  styleUrl: './blocked-users.component.scss',
})
export class BlockedUsersComponent implements OnInit {
  private readonly peopleState = inject(PeopleStateService);
  private readonly peopleService = inject(PeopleService);
  private readonly toastService = inject(ToastService);
  private readonly profiles = inject(ProfilesService);
  blockedUids: string[] = [];
  blockedUsers: UserClass[] = [];
  userProfile: UserClass = new UserClass();

  ngOnInit(): void {
    this.getBlockedUsers();
  }

  getBlockedUsers() {
    this.userProfile = this.peopleState.userProfile;
    this.blockedUids = this.userProfile.blockedPeople ?? [];
    this.blockedUsers = this.peopleState.userProfiles().filter(profile =>
      this.blockedUids.includes(profile.uid),
    );
    console.log(this.blockedUids, this.blockedUsers);
    console.log(this.peopleState.forUserSubject, this.peopleState.userProfile);
  }

  async unblockUser(uid: string) {
    this.blockedUids = this.blockedUids.filter(ui => ui !== uid);
    console.log(uid);
    console.log(this.blockedUids);
    try {
      await this.peopleService.updateUserData(
        { blockedPeople: this.blockedUids },
        this.userProfile.key,
      );
      this.profiles.saveProfile(this.userProfile.uid, {
        blockedPeople: this.blockedUids,
      });
      this.blockedUsers = this.blockedUsers.filter(u => u.uid !== uid);
      this.userProfile.blockedPeople = this.blockedUids;
      const forUserSubject = this.peopleState.forUserSubject;
      forUserSubject.userProfile = this.userProfile;
      this.peopleState.userSubject.next(forUserSubject);
      await this.toastService.show('A tiltás feloldása sikeres.', 'success');
    } catch {
      await this.toastService.show('A tiltás feloldása sikertelen.', 'error');
    } finally {
    }
  }
}
