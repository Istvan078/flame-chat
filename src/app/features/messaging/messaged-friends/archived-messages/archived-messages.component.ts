import { PeopleService } from 'src/app/features/people/people.service';
import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { Router } from '@angular/router';
import { SharedModule } from 'src/app/shared/shared.module';
import { UserClass } from 'src/app/features/people/user.model';
import { PeopleStateService } from 'src/app/features/people/people-state.service';
import { PageIntroComponent } from 'src/app/shared/components/page-intro/page-intro.component';

@Component({
  selector: 'app-archived-messages',
  templateUrl: './archived-messages.component.html',
  styleUrl: './archived-messages.component.scss',
  standalone: true,
  imports: [SharedModule, PageIntroComponent],
})
export class ArchivedMessagesComponent implements OnInit {
  archivedFriendsMess: any[] = [];
  @Input() lastMsgsWithFriends: any[] = [];
  userProfile: UserClass = new UserClass();
  // @Output() toFriendsMessage = new EventEmitter();
  // @Output() cancelArchiFriend = new EventEmitter();
  userFriends: any[] = [];
  isMessMenu: boolean = false;
  constructor(
    private router: Router,
    private utilServ: PeopleStateService,
    private base: PeopleService,
  ) {}

  async ngOnInit() {
    if (this.utilServ.archivedFriends.length > 0) {
      this.archivedFriendsMess = this.utilServ.archivedFriends;
    }
  }
  async getMessageUser(mess: any) {
    this.router.navigate(['/message/' + mess.friendId]);
  }
  cancelArchFriend(i: number, friend: any) {
    this.userProfile = this.utilServ.userProfile;
    this.archivedFriendsMess.splice(i, 1);
    const body: any = { archived: false, archivedAftNewMess: false };
    friend.archived = false;
    friend.archivedAftNewMess = false;
    this.base.updateFriend(friend.friendKey, body, this.userProfile.key);
    this.utilServ.archFriendsUidsArr.splice(i, 1);
    // this.cancelArchiFriend.emit(friend);
  }
}
