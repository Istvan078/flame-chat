import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  OnInit,
} from '@angular/core';
import { CommentsStateService } from '../comments-state.service';
import { CommentItemComponent } from '../comment-item/comment-item.component';
import { CommentInputComponent } from '../comment-input/comment-input.component';

@Component({
  selector: 'app-post-comments',
  imports: [CommentItemComponent, CommentInputComponent],
  providers: [CommentsStateService],
  templateUrl: './post-comments.component.html',
  styleUrl: './post-comments.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostCommentsComponent implements OnInit {
  readonly postId = input.required<string>();
  readonly commentsState = inject(CommentsStateService);

  ngOnInit(): void {
    void this.commentsState.loadComments(this.postId());
  }
}
