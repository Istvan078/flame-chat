import { Routes } from '@angular/router';
import { HomeComponent } from './features/home/home.component';
import { SignedInTabsComponent } from './shell/tabs/tabs.component';
import { MainMenuComponent } from './shell/main-menu/main-menu.component';

export const signedInRoutes: Routes = [
  {
    path: '',
    component: SignedInTabsComponent,
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },
      { path: 'home', component: HomeComponent },
      {
        path: 'messages',
        loadComponent: () =>
          import('./features/messaging/messaged-friends/messaged-friends.component').then(
            mod => mod.MessagedFriendsComponent,
          ),
      },
      {
        path: 'friends',
        loadComponent: () =>
          import('./features/friendships/friends-page/friends-page.component').then(
            mod => mod.FriendsPageComponent,
          ),
      },
      { path: 'main-menu', component: MainMenuComponent },
      {
        path: 'main-menu/blocked-users',
        loadComponent: () =>
          import('./features/settings/blocked-users/blocked-users.component').then(
            m => m.BlockedUsersComponent,
          ),
      },
      {
        path: 'main-menu/archive',
        loadComponent: () =>
          import('./features/messaging/messaged-friends/archived-messages/archived-messages.component').then(
            m => m.ArchivedMessagesComponent,
          ),
      },
      {
        path: 'main-menu/language',
        loadComponent: () =>
          import('./features/settings/language/language.component').then(
            m => m.LanguageComponent,
          ),
      },
      {
        path: 'main-menu/privacy',
        loadComponent: () =>
          import('./features/settings/privacy/privacy.component').then(
            m => m.PrivacyComponent,
          ),
      },
    ],
  },
  {
    path: 'message/:friendId',
    loadComponent: () =>
      import('./features/messaging/message/message.component').then(
        mod => mod.MessageComponent,
      ),
  },
  {
    path: 'album/:uid',
    loadComponent: () =>
      import('./features/people/album/album.component').then(
        mod => mod.AlbumComponent,
      ),
  },
  {
    path: ':uid/friend-profile',
    loadComponent: () =>
      import('./features/people/friend-profile/friend-profile.component').then(
        mod => mod.FriendProfileComponent,
      ),
  },
  {
    path: 'archived-messages',
    loadComponent: () =>
      import('./features/messaging/messaged-friends/archived-messages/archived-messages.component').then(
        mod => mod.ArchivedMessagesComponent,
      ),
  },
  { path: '**', redirectTo: '' },
];
