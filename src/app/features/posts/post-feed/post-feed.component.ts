import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
} from '@angular/core';
import { PostsStateService } from '../services/posts-state.service';
import { PostCardComponent } from '../post-card/post-card.component';

@Component({
  selector: 'app-post-feed',
  imports: [PostCardComponent],
  templateUrl: './post-feed.component.html',
  styleUrl: './post-feed.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostFeedComponent implements OnInit {
  readonly postsState = inject(PostsStateService);
  ngOnInit(): void {
    void this.postsState.loadPosts();
  }
}
