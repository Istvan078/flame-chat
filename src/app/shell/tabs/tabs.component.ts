import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonBadge,
  IonIcon,
  IonLabel,
  IonTabBar,
  IonTabButton,
  IonTabs,
} from '@ionic/angular';
import { TranslateModule } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { AuthService } from 'src/app/core/session/auth.service';
import { FriendshipStateService } from 'src/app/features/friendships/friendship-state.service';
import { MessagesService } from 'src/app/features/messaging/messages.service';
import { PeopleStateService } from 'src/app/features/people/people-state.service';
import { PeopleService } from 'src/app/features/people/people.service';

@Component({
  selector: 'app-signed-in-tabs',
  standalone: true,
  imports: [
    IonTabs,
    IonTabBar,
    IonTabButton,
    IonIcon,
    IonLabel,
    IonBadge,
    TranslateModule,
  ],
  styleUrl: './tabs.component.scss',
  templateUrl: './tabs.component.html',
})
export class SignedInTabsComponent implements OnInit {
  private messagesService = inject(MessagesService);
  private router = inject(Router);
  private peopleService = inject(PeopleService);
  private peopleStateService = inject(PeopleStateService);
  private auth = inject(AuthService);
  readonly friendshipState = inject(FriendshipStateService);

  userLoggedIn = false;
  userLoggedInSubjSub: Subscription = Subscription.EMPTY;

  ngOnInit(): void {
    this.userLoggedInSubjSub = this.auth.userLoggedInSubject.subscribe(usr => {
      this.userLoggedIn = usr.uid ? true : false;
    });
    const int = setInterval(() => {
      if (this.peopleStateService.userProfile?.key) {
        this.peopleService.isUserOnline(
          this.peopleStateService.userProfile?.key,
          false,
        );
        this.listenMsgDeliveries();
        clearInterval(int);
      }
    }, 200);
  }

  isRouteActive(path: string): boolean {
    return this.router.url.includes(path);
  }

  listenMsgDeliveries() {
    this.messagesService.listenConversation(
      this.peopleStateService.userProfile.key,
    );
  }

  ngOnDestroy(): void {
    if (this.userLoggedInSubjSub) this.userLoggedInSubjSub.unsubscribe();
  }
}
