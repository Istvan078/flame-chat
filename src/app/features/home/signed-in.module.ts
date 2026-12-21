import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { HomeComponent } from './home.component';
import { SharedModule } from '../../shared/shared.module';
import { RouterModule } from '@angular/router';
import { MainMenuModalComponent } from '../../shell/main-menu-modal/main-menu-modal.component';
import { signedInRoutes } from '../../signed-in.routes';
import { PostCardComponent } from '../posts/post-card/post-card.component';
import { PostFeedComponent } from '../posts/post-feed/post-feed.component';
import { PostComposerComponent } from '../posts/post-composer/post-composer.component';
import { OnlineFriendsComponent } from '../presence/components/online-friends/online-friends.component';
import { FriendRequestsComponent } from '../friendships/components/friend-requests/friend-requests.component';
import { FriendSuggestionsComponent } from '../friendships/components/friend-suggestions/friend-suggestions.component';
import { PeopleSearchComponent } from '../people/components/people-search/people-search.component';

// HA NINCS DISPLAYNAME A USERNEK NEM LÉPHET BE A CHAT ÚTVONALRA //
// Visszanavigálom profillétrehozó felületre
// const chatCanActivate: CanActivateFn = (route, state) => {
//   const router = inject(Router);
//   if (route.params['uid']) {
//     router.navigate(['/profile/' + route.params['uid']]);
//     return false;
//   }
//   return true;
// };

@NgModule({
  declarations: [HomeComponent, MainMenuModalComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [
    SharedModule,
    RouterModule.forChild(signedInRoutes),
    PostCardComponent,
    PostFeedComponent,
    PostComposerComponent,
    OnlineFriendsComponent,
    FriendRequestsComponent,
    FriendSuggestionsComponent,
    PeopleSearchComponent,
  ],
  exports: [],
})
export class ChatModule {}
