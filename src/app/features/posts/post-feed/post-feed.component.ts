import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  OnInit,
  viewChild,
} from '@angular/core';
import { PostsStateService } from '../services/posts-state.service';
import { PostCardComponent } from '../post-card/post-card.component';
import { IonSpinner } from '@ionic/angular';

@Component({
  selector: 'app-post-feed',
  imports: [PostCardComponent, IonSpinner],
  templateUrl: './post-feed.component.html',
  styleUrl: './post-feed.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostFeedComponent implements OnInit {
  private readonly sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');

  readonly postsState = inject(PostsStateService);

  constructor() {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        void this.postsState.loadMorePosts();
      }
    });

    inject(DestroyRef).onDestroy(() => observer.disconnect());

    effect(() => {
      this.postsState.posts();

      const el = this.sentinel()?.nativeElement;

      observer.disconnect();
      if (el) observer.observe(el);
    });
  }

  ngOnInit(): void {
    void this.postsState.loadPosts();
  }
}
