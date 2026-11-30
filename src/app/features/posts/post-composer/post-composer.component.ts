import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { IonicModule } from 'src/app/shared/ionic.module';
import { SharedModule } from 'src/app/shared/shared.module';
import { PostsStateService } from '../services/posts-state.service';
import { UserClass } from '../../people/user.model';

@Component({
  selector: 'app-post-composer',
  imports: [IonicModule, SharedModule],
  templateUrl: './post-composer.component.html',
  styleUrl: './post-composer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostComposerComponent {
  private readonly postsState = inject(PostsStateService);

  readonly userProf = input.required<UserClass>();
  readonly userProfiles = input.required<UserClass[]>();

  readonly message = signal('');
  readonly publishing = signal(false);
  readonly error = signal<string | null>(null);

  readonly canPublish = computed(
    () => this.message().trim().length >= 2 && !this.publishing(),
  );

  async publishPost() {
    if (!this.canPublish()) return;
    this.publishing.set(true);
    this.error.set(null);

    try {
      await this.postsState.publishPost(
        this.message().trim(),
        this.userProf(),
        this.userProfiles(),
      );
      this.message.set('');
    } catch (err) {
      this.error.set('Failed to publish post.');
    } finally {
      this.publishing.set(false);
    }
  }
}
