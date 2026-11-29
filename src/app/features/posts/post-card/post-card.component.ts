import { Component, computed, inject, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { IonicModule } from 'src/app/shared/ionic.module';
import { SharedModule } from 'src/app/shared/shared.module';
import { Post } from '../post.model';
import { DomSanitizer } from '@angular/platform-browser';
import { PeopleStateService } from '../../people/people-state.service';

@Component({
  selector: 'app-post-card',
  imports: [IonIcon, IonicModule, SharedModule],
  templateUrl: './post-card.component.html',
  styleUrl: './post-card.component.scss',
})
export class PostCardComponent {
  readonly post = input.required<Post>();
  private readonly sanitizer = inject(DomSanitizer);
  private readonly peopleState = inject(PeopleStateService);

  readonly author = computed(() =>
    this.peopleState.userProfiles.find(
      user => user.key === this.post().userKey,
    ),
  );

  readonly iframeUrl = computed(() => {
    const src = this.post().iFrame;
    if (!src) return null;

    try {
      const url = new URL(src);

      const isYoutube =
        url.origin === 'https://www.youtube.com' &&
        /^\/embed\/[\w-]{11}$/.test(url.pathname);

      if (url.username || url.password) return null;
      if (!isYoutube) return null;

      return this.sanitizer.bypassSecurityTrustResourceUrl(url.href);
    } catch (err) {
      return null;
    }
  });
}
