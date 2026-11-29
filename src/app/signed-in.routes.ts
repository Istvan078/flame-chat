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
    path: 'my-posts',
    loadComponent: () =>
      import('./features/posts/my-posts/my-posts.component').then(
        mod => mod.MyPostsComponent,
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
  {
    path: 'feeds',
    loadComponent: () =>
      import('./features/posts/news/news.component').then(
        mod => mod.NewsComponent,
      ),
  },
  { path: '**', redirectTo: '' },
];
