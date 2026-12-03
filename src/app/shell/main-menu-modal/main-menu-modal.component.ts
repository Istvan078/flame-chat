import { PeopleService } from 'src/app/features/people/people.service';
import { Component, inject, OnInit } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { UserClass } from 'src/app/features/people/user.model';
import { PeopleStateService } from 'src/app/features/people/people-state.service';
import { ProfilesService } from 'src/app/features/people/profiles.service';

@Component({
  selector: 'app-main-menu-modal',
  templateUrl: './main-menu-modal.component.html',
  styleUrl: './main-menu-modal.component.scss',
  standalone: false,
})
export class MainMenuModalComponent implements OnInit {
  private readonly profiles = inject(ProfilesService);
  blockedPeople: any[] = [];
  userProfiles: UserClass[] = [];
  blockedPeopleUidsArr: string[] = [];
  userProfile: UserClass = new UserClass();
  constructor(
    public dialogRef: MatDialogRef<MainMenuModalComponent>,
    private util: PeopleStateService,
    private base: PeopleService
  ) {}

  ngOnInit(): void {
    this.userProfiles = this.util.userProfiles();
    this.userProfile = this.util.userProfile;
    if (this.blockedPeople.length) {
      this.blockedPeopleUidsArr = this.blockedPeople;
      const blockedProfs = this.userProfiles.filter(usr =>
        this.blockedPeople.includes(usr.uid)
      );
      this.blockedPeople = blockedProfs;
    }
  }

  unblockPerson(person: any, i: number) {
    this.blockedPeopleUidsArr.splice(i, 1);
    this.blockedPeople = this.blockedPeople.filter(bP => bP.uid !== person.uid);
    this.userProfile.blockedPeople = this.blockedPeopleUidsArr;
    this.base.updateUserData(
      { blockedPeople: this.blockedPeopleUidsArr },
      this.userProfile.key,
    );
    this.profiles.saveProfile(this.userProfile.uid, {
      blockedPeople: this.blockedPeopleUidsArr,
    });
    if (this.blockedPeople.length === 0) this.dialogRef.close();
  }
}
