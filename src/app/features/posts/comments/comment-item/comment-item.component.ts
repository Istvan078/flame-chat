import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { PostComment } from '../comment.model';
import { PeopleStateService } from 'src/app/features/people/people-state.service';
import { PostsStateService } from '../../services/posts-state.service';
import { UtilityService } from 'src/app/services/utility.service';

@Component({
  selector: 'app-comment-item',
  imports: [],
  templateUrl: './comment-item.component.html',
  styleUrl: './comment-item.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommentItemComponent {
  readonly comment = input.required<PostComment>();

  private readonly peopleState = inject(PeopleStateService);
  private readonly postsState = inject(PostsStateService);
  private readonly utilityService = inject(UtilityService);

  readonly author = computed(() =>
    this.peopleState.userProfiles.find(u => u.uid === this.comment().userId),
  );
  readonly displayName = computed(
    () => this.author()?.displayName || 'Unknown user',
  );
  readonly profilePicture = computed(
    () => this.author()?.profilePicture || null,
  );
  readonly timeString = computed(() =>
    this.utilityService.calcMinutesPassed(this.comment().timeStamp),
  );
  readonly isOwnComment = computed(
    () => this.postsState.currentUserUid() === this.comment().userId,
  );
}
